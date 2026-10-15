# HiStock

HiStock is a mobile-first B2B SaaS for inventory, sales, purchasing, contacts, and business reporting. It targets small and medium-sized businesses in Tunisia first, with internationalization built into the foundation.

The product is being developed as a modular monolith: Flutter clients use a versioned NestJS REST API backed by PostgreSQL, while Redis supports queues, caching, and short-lived operational data. PostgreSQL remains the authoritative store.

## Project status

Phases 1 and 2 provide the application foundation and authentication. Phase 3 multi-tenant organizations, memberships, invitations, default RBAC, audit events, and connected Flutter/admin screens are implemented, with remaining acceptance gates documented in [Phase 3 acceptance](docs/phase-3-acceptance.md). Phase 4 catalog foundations and API-backed Flutter/admin workflows are in progress; see [Phase 4 progress](docs/phase-4-progress.md) for delivered scope and open gates. Inventory and sales behavior remain future work. See [Phase 1 acceptance](docs/phase-1-acceptance.md) for earlier foundation evidence.

## Repository layout

```text
histock/
├── apps/
│   ├── admin/        # Next.js owner/admin portal
│   ├── api/          # NestJS modular monolith
│   └── mobile/       # Flutter Android/iOS application
├── docs/             # Architecture and engineering decisions
├── infra/            # Infrastructure guidance
├── packages/         # Shared TypeScript packages when justified
├── compose.yaml      # Local PostgreSQL and Redis
└── package.json      # Root development commands
```

## Prerequisites

- Git 2.40 or newer.
- Node.js 22.11.0 and pnpm 10.28.2 (both pinned by the repository).
- Flutter 3.35.6 with Dart 3.9.2.
- Docker Desktop or Docker Engine with Compose v2.
- Android Studio and an Android SDK for mobile device testing. macOS with Xcode is required for iOS builds.

## Local setup

1. Clone the repository and enter its root.
2. Create an untracked environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

   On macOS or Linux, use `cp .env.example .env`.

3. Replace the `replace-with-...` values in `.env`, especially PostgreSQL and Redis passwords and the auth signing/encryption keys. Keep each service password consistent with its connection URL. URL-encode passwords containing reserved URL characters. Choose unused `PORT`, `ADMIN_PORT`, and `FLUTTER_WEB_PORT` values.
4. Install dependencies, prepare local services, generate the Prisma client, and apply committed migrations without resetting data:

   ```sh
   pnpm setup
   ```

5. Start the entire development stack with one command:

   ```sh
   pnpm dev
   ```

   This starts or reuses PostgreSQL and Redis, then runs NestJS, Next.js, the local test-mail inbox, and Flutter in Chrome. Press Ctrl+C to stop managed app processes; database volumes are retained. On Windows PowerShell installations that block `pnpm.ps1`, use `pnpm.cmd dev` and `pnpm.cmd setup`.

6. To use an Android emulator instead of Chrome, start the emulator in Android Studio and run:

   ```sh
   pnpm dev:android
   ```

Chrome uses `localhost`; the Android emulator uses `10.0.2.2`. A physical device needs a separate build with the development machine's LAN address and an appropriate firewall rule. App ports come from `.env`, including `FLUTTER_WEB_PORT`. Startup reports port conflicts. On this Windows machine, local `.env` uses API 3002, admin 3003, and Flutter web 3004 because 3000/3001 are occupied.

For local login testing, set `LOGIN_ADMIN_MAIL`, `LOGIN_ADMIN_PASSWORD`, `LOGIN_USER_MAIL`, and `LOGIN_TEST_PASSWORD` in the ignored root `.env`. Run `pnpm --dir apps/api run test:accounts:seed` to create verified login accounts in the **local loopback PostgreSQL database only**. The local seeder accepts 8-character test passwords; public sign-up still requires at least 12 characters. It never prints credentials or changes an existing account's password. It creates users, not organization roles; create an organization and invite the second account through the application to test RBAC.

Sign-up verification emails are captured locally at `http://127.0.0.1:8025` when the default loopback SMTP configuration is used. The inbox does not deliver real email and is available only while `pnpm dev` runs.

## Local endpoints

| Service    | Address                               | Purpose                       |
| ---------- | ------------------------------------- | ----------------------------- |
| Admin      | `http://localhost:${ADMIN_PORT}`         | Business administration shell |
| API        | `http://localhost:${PORT}/api/v1`        | Versioned REST API            |
| Flutter    | `http://localhost:${FLUTTER_WEB_PORT}`   | Chrome development app        |
| Health     | `http://localhost:${PORT}/api/v1/health` | Dependency-aware API status   |
| PostgreSQL | `localhost:${POSTGRES_PORT}`             | Authoritative local database  |
| Redis      | `localhost:${REDIS_PORT}`                | Local cache and job transport |

PostgreSQL and Redis bind only to host loopback by default. They must not be exposed to a public interface.

## Common commands

| Command                  | Result                                               |
| ------------------------ | ---------------------------------------------------- |
| `pnpm dev`               | Start the full development stack and Flutter Chrome  |
| `pnpm dev:android`       | Start the stack and an existing Android emulator     |
| `pnpm dev:api`           | Start only the API (requires local dependencies)     |
| `pnpm dev:admin`         | Start only admin (requires a ready API)              |
| `pnpm dev:flutter`       | Start only Flutter Chrome (requires a ready API)     |
| `pnpm setup`             | Install dependencies and apply committed migrations  |
| `pnpm infra:up`          | Start local dependencies and wait for health checks  |
| `pnpm infra:down`        | Stop dependencies while preserving data volumes      |
| `pnpm infra:logs`        | Follow dependency logs                               |
| `pnpm db:migrate`        | Apply committed Prisma migrations without a reset    |
| `pnpm db:migrate:dev`    | Intentionally create a development migration         |
| `pnpm db:migrate:deploy` | Apply committed migrations non-interactively         |
| `pnpm format:check`      | Check TypeScript, documentation, and Dart formatting |
| `pnpm lint`              | Lint Node.js applications and analyze Flutter        |
| `pnpm typecheck`         | Type-check Node.js applications                      |
| `pnpm test`              | Run Node.js and Flutter tests                        |
| `pnpm build`             | Build API and admin production artifacts             |
| `pnpm check`             | Run the complete local quality gate                  |

## Documentation

- [Compact AI project context](docs/ai-context.md)
- [Development guide](docs/development.md)
- [Database and migrations](docs/database.md)
- [Architecture and domain boundaries](docs/architecture.md)
- [MVP scope](docs/mvp-scope.md)
- [Domain model and invariants](docs/domain-model.md)
- [API conventions](docs/api-conventions.md)
- [Authentication and session security](docs/authentication.md)
- [Offline synchronization](docs/offline-sync.md)
- [Security model](docs/security.md)
- [Testing strategy](docs/testing.md)
- [15-phase roadmap](docs/roadmap.md)
- [Phase 1 acceptance](docs/phase-1-acceptance.md)
- [Detailed development setup](docs/development-setup.md)
- [Troubleshooting](docs/troubleshooting.md)

## Non-negotiable engineering rules

- Every business-owned record is scoped to an organization, and tenant access is derived from authenticated membership.
- Stock changes use immutable movements and an atomically updated balance projection.
- Money and inventory quantities never use binary floating-point arithmetic.
- Retried writes are idempotent; duplicate sales or stock movements must not be possible.
- PostgreSQL is authoritative. Redis and mobile SQLite are recoverable projections or operational stores.
- Offline transactions remain visibly pending until the server commits them.
- Persist UTC instants and render them in the organization's IANA time zone.
- Never commit credentials, populated environment files, customer data, or production exports.

## Support and troubleshooting

Start with [the troubleshooting guide](docs/troubleshooting.md). When reporting a setup issue, include the operating system, tool versions, the failing command, sanitized logs, and whether `docker compose ps` reports healthy dependencies. Never include credentials or customer data.
