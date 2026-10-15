# HiStock AI Context

Use this short reference when giving an AI assistant HiStock-specific context. Read the linked source document only when a task needs its details.

## Project

HiStock is a mobile-first B2B inventory and business-management SaaS for small and medium-sized businesses, starting in Tunisia. The repository is a pnpm monorepo with a Flutter mobile app, Next.js admin portal, and NestJS modular-monolith API.

## Architecture

- `apps/mobile`: Flutter Android/iOS client; feature-first, with a Drift local-settings database. Business caching and offline outbox are later-phase work.
- `apps/admin`: Next.js owner/admin portal. All business operations go through the API.
- `apps/api`: NestJS modular monolith; PostgreSQL via Prisma, Redis for disposable operational data.
- `packages/`: add shared packages only when there is a real second consumer.
- PostgreSQL is authoritative. The API is the trusted business-logic and authorization boundary.

## Invariants

- Scope business records and persistence queries by organization; derive tenant access from authenticated membership.
- Keep domain ownership explicit; coordinate cross-domain operations through application services.
- Stock changes create immutable movements and update balances atomically.
- Avoid floating-point arithmetic for money and quantities; preserve API decimal values as strings where applicable.
- Make retryable writes idempotent. Keep offline work visibly pending until the server commits it.
- Persist instants in UTC and render using the organization's IANA time zone.
- Never commit credentials, populated environment files, or customer data.

## Commands

- `pnpm dev`: API and admin; `pnpm dev:api` / `pnpm dev:admin`: run separately.
- `pnpm infra:up` / `pnpm infra:down`: start/stop local PostgreSQL and Redis.
- `pnpm db:generate` / `pnpm db:migrate`: generate Prisma client / develop migrations.
- `pnpm check`: full format, lint, typecheck, test, and build gate.
- Mobile dependencies/tests: run `flutter pub get` / `flutter test` from `apps/mobile`.

## Read More

- Setup and exact tool versions: [development setup](development-setup.md)
- Domain boundaries and data rules: [architecture](architecture.md), [domain model](domain-model.md)
- API contract conventions: [API conventions](api-conventions.md)
- Scope and acceptance criteria: [MVP scope](mvp-scope.md), [Phase 1 acceptance](phase-1-acceptance.md)
- Verification expectations: [testing](testing.md)
