# Database and Migrations

## Ownership

PostgreSQL is the authoritative store for server-side business and security data. NestJS accesses it through Prisma; controllers do not issue SQL or Prisma queries directly. Redis is disposable operational infrastructure, not a system of record.

The Flutter app has a separate on-device Drift/SQLite database for local settings. It does not yet contain cached tenant business records or an offline outbox. Those belong to later phases and must not be treated as implemented here.

## Schema evolution

The Prisma schema is in `apps/api/prisma/schema.prisma`. The initial migration installs PostgreSQL's `citext` extension; Phase 2 adds authentication tables; Phase 3 adds organizations, memberships, roles, permissions, invitations, and audit logs. The Phase 3 models and migration details are in [Phase 3 acceptance](phase-3-acceptance.md). Future business tables must include `organizationId` and tenant-aware foreign keys/indexes.

Drift's initial client schema is in `apps/mobile/lib/src/core/database/app_database.dart`. It contains only local key/value settings; the Riverpod database provider owns the connection lifecycle. Schema changes require a versioned Drift migration and migration tests.

## Local workflow

Start PostgreSQL and Redis using the root Compose file. Host ports bind to `127.0.0.1` by default.

```sh
pnpm infra:up
pnpm db:generate
pnpm db:migrate
```

`pnpm db:migrate` is for local schema development and may create a migration. Review and commit the generated migration with the Prisma schema change. To apply only committed migrations to a clean local database, use:

```sh
pnpm db:migrate:deploy
```

`pnpm db:studio` opens Prisma Studio. Flutter Drift code is generated from the mobile package with:

```sh
cd apps/mobile
dart run build_runner build --delete-conflicting-outputs
flutter test test/core/database
```

Never edit generated Drift files manually. The package lockfile must be updated when changing Flutter dependencies.

## Safety

- Use local-only credentials from `.env.example`; never commit a populated `.env` or production connection string.
- Keep database and Redis ports loopback-bound. Do not expose them to a public or untrusted network.
- Do not add synthetic business seed data that could be mistaken for real customer data.
- Apply migrations in CI against an empty PostgreSQL instance. Test data-preserving upgrade paths before deploying later schema changes.
- Local Compose volumes persist when running `pnpm infra:down`; `docker compose down --volumes` deletes them.
