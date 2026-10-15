# 15-phase development roadmap

The sequence is gated: each phase defines working code, automated tests, documentation, and evidence before the next begins. Time ranges are planning estimates for a focused solo developer, not delivery guarantees. Customer discovery starts in Phase 1 rather than waiting for launch.

## 1. Foundation and architecture — week 1

Create the repository, Flutter/NestJS/Next.js shells, local PostgreSQL and Redis, Prisma baseline, configuration validation, API health checks, navigation/theme/localization foundations, tests, CI, and architecture documentation.

**Exit:** every item in [Phase 1 acceptance](phase-1-acceptance.md) has reproducible evidence.

## 2. Authentication and security — weeks 2–3

Implement registration, verification, login, Argon2id password hashing, recovery, short access tokens, rotating hashed refresh sessions, logout/revocation, secure mobile/web storage, abuse limits, and security audit events.

**Exit:** session rotation/replay tests, enumeration-resistant flows, and client authentication recovery pass.

## 3. Multi-tenant SaaS and RBAC — weeks 4–5

Implement organizations, onboarding, memberships, invitations, server-derived tenant context, owner/manager/cashier permissions, default location, organization settings, and tenant-isolation test matrices.

**Exit:** application and database constraints prevent cross-tenant access and references under adversarial tests.

## 4. Product catalog — weeks 6–7

Implement categories, products, variants, exact prices, units, SKU/barcode rules, archive behavior, list/search/filter, mobile CRUD, scanning, and admin catalog views.

**Exit:** catalog workflows work against the real API online, with authorization and tenant tests.

## 5. Inventory engine — weeks 8–9

Implement immutable movements, transaction-safe balance projections, initial stock, adjustments, counts, low-stock thresholds, negative-stock policy, idempotency, audit, and concurrency tests.

**Exit:** reconciliation, rollback, replay, and concurrent decrement tests prove stock invariants. Demonstrate this workflow to pilot candidates.

## 6. Customers and suppliers — week 10

Implement contact roles, details, search, balances/read models, histories, archive/merge policy, and mobile/admin workflows.

**Exit:** tenant-scoped contact workflows and balance projections are covered by integration tests.

## 7. Sales and point of sale — weeks 11–12

Implement cart, draft/completed sales, exact totals, customer selection, payments, receipts, returns/cancellation, stock orchestration, history/detail views, and idempotent checkout.

**Exit:** a cashier completes and corrects a sale without duplicate financial or stock effects under retries.

## 8. Purchasing and restocking — weeks 13–14

Implement purchase drafts/orders, partial/full receipt, supplier costs, payment tracking, purchase returns, and stock ledger integration.

**Exit:** receiving and return workflows reconcile inventory and supplier balances under transactional tests.

## 9. Offline-first synchronization — weeks 15–17

Implement Drift caches, durable outbox, device registration, operation dependencies, idempotent push, ordered change feed, atomic cursor application, retry/backoff, conflict UI, and recovery diagnostics.

**Exit:** crash-point, duplicate, ordering, rejection, and multi-device conflict tests pass; pending work is always honestly labeled.

## 10. Documents and payments — weeks 18–19

Implement atomic document sequences, invoice/receipt generation, private object storage, previews/sharing, payment allocation, correction rules, and branding basics.

**Exit:** documents reproduce committed source data, numbering is race-safe, and access is tenant protected.

## 11. Analytics and reporting — week 20

Implement sales trends, inventory valuation, best sellers, gross-margin estimates with clear assumptions, outstanding balances, filters/time zones, exports, and reconciliation links.

**Exit:** metrics reconcile to transaction fixtures and organization-local reporting boundaries.

## 12. Web admin and notifications — weeks 21–22

Complete owner workflows for team, catalog, oversight, settings, and reports. Implement low-stock/system notifications with preferences, deduplication, localization, and delivery observability.

**Exit:** responsive, accessible owner journeys and notification retry/permission paths pass.

## 13. Subscriptions and monetization — weeks 23–24

Implement plans, server-side entitlements, usage limits, trials/grace policy, manual activation and bank-transfer records, upgrade/downgrade behavior, and internal support controls with audit.

**Exit:** expired or downgraded accounts fail safely without losing business data, and entitlement bypass tests pass.

## 14. Production hardening — weeks 25–26

Complete observability, SLOs/alerts, dependency and secret scanning, performance/load tests, queue operations, managed secrets, backup/restore drills, migration runbooks, privacy/retention, security review, release signing, and store readiness.

**Exit:** staging release, restore, rollback/roll-forward, load, and incident exercises have recorded evidence.

## 15. Beta launch and commercialization — weeks 27–28

Onboard the narrow pilot cohort, migrate/validate data, train users, instrument activation and support, resolve launch blockers, finalize terms/privacy/support expectations, and establish feedback/release cadence.

**Exit:** at least one real business completes agreed workflows with reconciled data and a support/operations owner; aim for 1–2 paying pilots.

## Phase operating rule

For every phase: review the repository, define acceptance criteria, identify affected files, implement real integration, add tests, run formatting/lint/type checks/tests/builds, update documentation, report limitations, and stop before the next phase unless explicitly authorized. A mock screen or unexecuted test is not completion evidence.
