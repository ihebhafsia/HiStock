# Architecture and domain boundaries

## Goals

HiStock must remain trustworthy under concurrent stock operations, intermittent connectivity, tenant growth, and product iteration. The initial architecture optimizes for transactional correctness, understandable operations, and a small team's ability to ship safely.

## System context

```mermaid
flowchart LR
  Staff[Owner / cashier] --> Mobile[Flutter mobile app]
  Owner[Business owner] --> Admin[Next.js admin]
  Mobile -->|HTTPS JSON API| API[NestJS modular monolith]
  Admin -->|HTTPS JSON API| API
  API --> PG[(PostgreSQL)]
  API --> Redis[(Redis / BullMQ)]
  API -. later .-> Storage[(Object storage)]
  API -. telemetry .-> Observe[Logs / traces / errors]
```

- The Flutter app supports Android and iOS. Phase 1 establishes a Drift/SQLite local-settings database; business caching and a durable outbox are later-phase work.
- The Next.js portal supports owners and administrators; it does not bypass the API.
- The NestJS API is the only trusted business-logic boundary.
- PostgreSQL is the source of truth for business and security data.
- Redis holds queues, cache entries, rate-limit state, and other disposable operational data. It is never the only copy of a committed business event.
- Object storage is introduced when documents or attachments enter scope.

## Architectural style

The backend is a modular monolith. Domain modules run in one deployable process and one PostgreSQL database, allowing database transactions to preserve inventory and financial invariants. Module boundaries are explicit so a future extraction is possible only after operational evidence justifies it.

Controllers translate HTTP requests and responses. Application services authorize and coordinate use cases. Domain code owns invariants. Persistence adapters own Prisma queries and must always apply tenant scope. Controllers must not manipulate Prisma models directly.

The Flutter codebase is feature-first. Substantial features may separate presentation, application, domain, and data concerns; simple features should stay simple. Domain repository contracts must not depend on Drift, Dio, or Flutter widgets.

## Backend domains

| Domain          | Responsibility                                               | Must not own                  |
| --------------- | ------------------------------------------------------------ | ----------------------------- |
| Identity        | Credentials, sessions, password recovery, device identity    | Organization permissions      |
| Organizations   | Organizations, memberships, roles, invitations, locations    | Authentication secrets        |
| Catalog         | Categories, products, variants, SKUs, barcodes, prices       | Available stock               |
| Inventory       | Immutable stock movements, balances, counts, adjustments     | Sales pricing policy          |
| Contacts        | Customers, suppliers, contact balances view                  | Authentication users          |
| Sales           | Quotes/sales, items, returns, totals, checkout orchestration | Direct balance mutation       |
| Purchasing      | Purchase orders, receipts, returns, supplier costs           | Direct balance mutation       |
| Payments        | Payments and allocations                                     | External subscription billing |
| Documents       | Number sequences, invoice/receipt metadata, rendering jobs   | Sale state transitions        |
| Synchronization | Idempotent operation ingestion, change feed, device cursors  | Domain rule overrides         |
| Reporting       | Read models and business metrics                             | Authoritative writes          |
| Subscriptions   | Plans, entitlements, subscription lifecycle                  | Business payments             |
| Audit           | Append-only security and business audit events               | Primary domain state          |

Domains call public application interfaces rather than another module's repositories. Cross-domain workflows are coordinated in an application service and committed in one database transaction where atomicity is required.

## Repository structure

```text
apps/mobile/lib/
├── app/                  # bootstrap, router, theme, localization
├── core/                 # network, database, sync, security, errors
└── features/             # business-oriented feature slices

apps/api/src/
├── common/               # transport guards, filters, interceptors
├── config/               # validated runtime configuration
├── infrastructure/       # Prisma, Redis, queues, storage
└── modules/              # domain modules

apps/admin/
├── app/                  # routes and layouts
├── components/           # reusable accessible UI
└── lib/                  # API client and server-state configuration
```

Shared packages require a real second consumer. A package may contain generated API types or platform-neutral validation, but never tenant authorization or core inventory rules split away merely for reuse aesthetics.

## Data and transaction boundaries

- IDs are UUIDs generated by the client only for offline-capable operations, otherwise by the trusted service.
- Every business table carries `organization_id`; composite constraints prevent cross-tenant relationships.
- Money uses integer minor units when the currency has a fixed suitable scale, or PostgreSQL/Prisma decimal values with an explicit scale. JSON transports decimals as strings.
- Inventory quantity uses fixed-precision decimal values to support fractional units.
- Every stock-changing command creates immutable movements and updates balance projections in one transaction.
- Every retryable command records a tenant-scoped idempotency key and stable result in the same transaction.
- Persisted instants use UTC. The organization stores an IANA time zone such as `Africa/Tunis` for display and reporting boundaries.

## Deployment boundaries

Phase 1 runs locally with Dockerized PostgreSQL and Redis while applications run on the host. A production deployment may independently scale web, API, workers, database, and Redis, but this does not turn business modules into microservices.

Production readiness later requires TLS, private data services, managed secrets, backups with restore drills, migrations as a controlled release step, structured logs, traces, error monitoring, queue dashboards, and defined service-level objectives.

## Key decisions

1. **Modular monolith first:** lowest operational cost while retaining strong domain boundaries and ACID transactions.
2. **REST under `/api/v1`:** broadly supported on mobile, observable, cacheable where appropriate, and easy to document with OpenAPI.
3. **PostgreSQL authoritative:** one consistency model for tenant data, inventory, payments, and idempotency.
4. **Local outbox rather than transparent caching:** makes pending work and failed synchronization explicit.
5. **Single location in the MVP:** validates commercial workflows before multi-location transfer complexity.
