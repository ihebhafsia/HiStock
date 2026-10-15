# Development setup

This guide expands the root README for a clean Phase 1 environment.

## 1. Verify tools

```sh
git --version
node --version
pnpm --version
flutter --version
docker --version
docker compose version
```

Expected repository versions are Node.js `22.11.0`, pnpm `10.28.2`, Flutter `3.35.6`, and Dart `3.9.2`. Use the pinned versions for reproducible CI behavior. Docker Desktop must be running on Windows/macOS; a Docker Engine daemon must be running on Linux.

On Windows PowerShell systems that block script shims, use `pnpm.cmd`/`npm.cmd` or configure an organization-approved execution policy. Do not disable security controls globally just to run this project.

## 2. Configure environment

From the repository root:

```powershell
Copy-Item .env.example .env
```

Replace the PostgreSQL and Redis password placeholders with unique local values. Each password appears in both a service variable and its URL; update both. If a password contains `@`, `:`, `/`, `?`, `#`, `%`, or other reserved characters, percent-encode it in the URL.

The environment file is ignored by Git. Confirm before committing:

```sh
git status --short
```

Do not add `.env` with `--force` and do not put production credentials in local files.

## 3. Resolve dependencies

```sh
pnpm install --frozen-lockfile
cd apps/mobile
flutter pub get
cd ../..
```

The frozen install should fail when manifests and the lockfile disagree. Update lockfiles only as an intentional, reviewed dependency change.

## 4. Start PostgreSQL and Redis

```sh
pnpm infra:check
pnpm infra:up
docker compose ps
```

Both services should report `healthy`. Ports bind to `127.0.0.1` only. Existing local services on `5432` or `6379` must be stopped or the corresponding host ports changed consistently in `.env` and connection URLs.

## 5. Prepare the database

```sh
pnpm db:generate
pnpm db:migrate
```

Use `db:migrate` only in development when intentionally creating or applying a migration. CI and deployed environments use `pnpm db:migrate:deploy`, which applies already committed migrations without prompting or editing schema history.

## 6. Run applications

Start API and admin together:

```sh
pnpm dev
```

Or run them independently:

```sh
pnpm dev:api
pnpm dev:admin
```

Verify the aggregate health endpoint:

```sh
curl http://localhost:3001/api/v1/health
```

For Flutter, first list targets and then run:

```sh
cd apps/mobile
flutter devices
flutter run --dart-define=HISTOCK_API_BASE_URL=http://10.0.2.2:3001/api/v1
```

Networking by target:

| Target                      | API host                        |
| --------------------------- | ------------------------------- |
| Android Studio emulator     | `10.0.2.2`                      |
| Genymotion emulator         | `10.0.3.2`                      |
| iOS simulator               | `localhost`                     |
| Flutter desktop/web on host | `localhost`                     |
| Physical phone              | Development machine LAN address |

Physical-device access should be limited to a trusted development network. Do not bind PostgreSQL or Redis to the LAN.

## 7. Run quality gates

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Run `pnpm format` only when you intend to modify files. CI checks formatting without rewriting. iOS compilation requires macOS/Xcode and is recorded separately from Linux/Windows checks.

## 8. Stop local services

```sh
pnpm infra:down
```

This preserves named data volumes. `docker compose down --volumes` deletes the local PostgreSQL and Redis data; use it only for an intentional, disposable local reset after confirming the Compose project is `histock-local`.

## Setup verification record

Capture tool versions, operating system, migration identifier, `docker compose ps`, health response, commands run, Android target, and any skipped checks in the Phase 1 completion report. Sanitize credentials, tokens, connection strings, and personal paths before sharing logs.
