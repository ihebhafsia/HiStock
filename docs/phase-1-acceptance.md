# Phase 1 acceptance and evidence

Phase 1 creates a reliable development foundation. An initial authentication implementation is included and tested, but inventory, sales, purchasing, subscription, and offline synchronization are not claimed as functional.

Checked items below were verified locally on Windows 11 on 2026-10-13. Hosted CI and Android device checks remain open because neither a remote repository nor an Android target is available in this environment.

## Delivery checklist

### Repository — day 1

- [x] Git repository and root documentation exist.
- [x] Flutter, NestJS, and Next.js applications are initialized.
- [x] Package management, locked versions, formatting, and editor conventions are configured.

### Local infrastructure — day 2

- [x] PostgreSQL and Redis run through Docker Compose with healthy status.
- [x] Environment templates contain no real secrets and startup configuration is validated.
- [x] The API connects to both dependencies and the initial Prisma migration applies to an empty database.

### Flutter foundation — day 3

- [x] Riverpod and GoRouter are configured.
- [x] Light/dark themes and reusable design tokens exist.
- [x] English, French, and Arabic localization scaffolding supports RTL.
- [ ] The initial adaptive navigation shell runs.

### Backend foundation — day 4

- [x] Business-domain module skeletons establish ownership boundaries.
- [x] Prisma integration and fail-fast global request/config validation are configured.
- [x] `/api/v1/health`, liveness/readiness, and API versioning work.
- [x] Structured logging, request IDs, redaction, and centralized production-safe errors exist.

### Testing and CI — day 5

- [x] Flutter unit and widget tests run.
- [x] NestJS unit and dependency-backed integration tests run.
- [ ] Formatting, lint, type checks, builds, and GitHub Actions run.
- [x] Setup, architecture, security, sync, test, and roadmap documentation is current.

### Validation — days 6–7

- [x] The complete local development stack starts from documented steps, with documented host-port overrides for occupied ports.
- [x] Migrations and health checks succeed from a clean database.
- [ ] An Android emulator/device reaches the API and renders the app shell.
- [x] Setup defects are resolved and security defaults are reviewed locally.

## Acceptance criteria

| Criterion                                  | Result                                                                                                                                                          |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flutter launches on Android                | Debug APK built; device launch open because no Android device or AVD is available.                                                                              |
| NestJS serves `/api/v1/health`             | HTTP 200 at `http://127.0.0.1:3001/api/v1/health`; status `ok`, database and Redis `up`.                                                                        |
| Next.js admin launches                     | Production server returned HTTP 200 at `http://127.0.0.1:3100/`; its API proxy returned `service: histock-api`. Port 3000 was occupied.                         |
| PostgreSQL and Redis are reachable         | Compose startup waited for health; API readiness and 13 dependency-backed integration tests passed. Host ports 15432/16379 used because defaults were occupied. |
| Empty database migrates                    | `prisma migrate deploy` applied `20261012000000_foundation` and `20261013090000_auth_security` to the fresh local database.                                     |
| Mobile navigation/theme works              | Navigation, RTL, adaptive-layout, and dark-mode widget tests pass; device observation open.                                                                     |
| Tests and static checks pass               | `pnpm check` and `pnpm --dir apps/api run test:integration` run locally; full command result in report below.                                                   |
| CI executes successfully                   | Open: workflow exists, but repository has no remote or hosted run.                                                                                              |
| No production secrets are committed        | `.env` is ignored (`git check-ignore .env`); templates use development-only placeholders. No commit exists yet.                                                 |
| Setup and troubleshooting are reproducible | Fresh local database, migration, startup, and live health/proxy checks passed; independent clean-machine replay open.                                           |

## Suggested verification sequence

```sh
pnpm install --frozen-lockfile
pnpm infra:check
pnpm infra:up
pnpm db:generate
pnpm db:migrate:deploy
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Then start API/admin, request the health endpoints, and run Flutter on an Android target. Use `docker compose down` after validation; it preserves local data.

## Local completion report

- Working tree: uncommitted, no remote configured.
- Date/environment: 2026-10-13, Windows 11, Node 22.11, Flutter 3.35.6; PostgreSQL and Redis via Docker Compose.
- Automated results: `pnpm check` passed, including formatting, lint, type checks, 16 API unit tests, 18 Flutter tests, and Node builds. `pnpm --dir apps/api run test:integration` passed 13 tests. `flutter build apk --debug` produced an APK.
- Live checks: API readiness reported PostgreSQL and Redis up; admin page and its API proxy returned HTTP 200.
- Migrations: `20261012000000_foundation` and `20261013090000_auth_security` applied to a fresh local database.
- Open verification: no Android device/AVD available for `flutter run`; in-app browser unavailable for visual inspection; no remote repository for hosted GitHub Actions. These are not counted as passing.
- Deferred modules: inventory, sales, purchasing, subscriptions, and offline synchronization remain roadmap work.
