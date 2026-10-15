# Troubleshooting

## Docker commands cannot connect

**Symptoms:** `docker compose` reports that the daemon or named pipe/socket is unavailable.

Start Docker Desktop on Windows/macOS or the Docker service on Linux, wait until it reports ready, then run:

```sh
docker version
docker compose version
pnpm infra:up
```

Installing the CLI alone is not enough; the daemon must be running.

## Compose rejects missing variables

**Symptom:** configuration fails with `Set POSTGRES_PASSWORD in .env` or the equivalent Redis message.

Copy `.env.example` to `.env` and replace the placeholders. Run commands from the repository root because Compose discovers `.env` there.

## PostgreSQL or Redis port is already allocated

Check the process or container already using `5432`/`6379`. Either stop the conflicting disposable local service or choose another host port in `.env`, then update `DATABASE_URL`/`REDIS_URL` to match. The container-side ports remain `5432` and `6379`.

## Password changed but an existing volume rejects it

PostgreSQL initialization variables apply only when its data directory is first created. Changing `.env` does not rewrite the password stored in an existing database. Prefer changing the database role password deliberately and keeping the URL synchronized.

For a disposable environment only, you may stop the stack and delete its named volumes with `docker compose down --volumes`, then initialize again. This permanently removes local database and Redis data. First verify with `docker compose ls` that the target project is `histock-local`; never use this reset against shared or production data.

## A dependency remains unhealthy

```sh
docker compose ps
docker compose logs postgres
docker compose logs redis
```

Look for invalid credentials, disk exhaustion, a stale incompatible volume, or an occupied port. Do not paste unsanitized environment output into an issue.

## `pnpm` is blocked in PowerShell

Windows may resolve `pnpm.ps1`, then block it under the configured execution policy. Use the command shim:

```powershell
pnpm.cmd --version
pnpm.cmd install --frozen-lockfile
```

Changing machine-wide execution policy is not required. If policy changes are desired, follow the organization's Windows security guidance.

## Frozen pnpm install fails

If `package.json` and `pnpm-lock.yaml` disagree, determine whether an intended dependency change was made. Regenerate the lockfile with the pinned pnpm version only as part of that change, review the diff, and commit both files. Do not bypass the frozen install in CI.

## Prisma cannot reach PostgreSQL

1. Confirm `docker compose ps` shows PostgreSQL healthy.
2. Compare `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, and `POSTGRES_PORT` with `DATABASE_URL`.
3. Confirm reserved password characters are URL-encoded.
4. Run the command from the repository root so the expected environment loading path is used.
5. Inspect sanitized API and PostgreSQL logs.

Do not run destructive schema commands against a database whose environment is uncertain.

## Migration fails on a clean database

Record the migration name and full sanitized error. Check that migrations are committed in order and the Prisma client/schema versions match the lockfile. A clean-database failure is a release blocker; do not use manual SQL changes to hide it.

## API health is down while the process runs

Use the liveness endpoint to distinguish process health from dependency readiness:

```sh
curl http://localhost:3001/api/v1/health/live
curl http://localhost:3001/api/v1/health/ready
```

Then check validated configuration, PostgreSQL/Redis health, request-correlated API logs, and whether migrations have applied. Health details intentionally avoid exposing credentials or internal topology.

## Android emulator cannot reach the API

- Use `10.0.2.2`, not `localhost`, for the standard Android emulator.
- Confirm the API listens on the configured development interface and Windows/macOS firewall allows the application as intended.
- Request the health URL from the emulator/browser if available.
- Keep `localhost` for iOS Simulator.
- A physical phone needs the development machine's LAN address and the same trusted network.

Never expose PostgreSQL or Redis to solve mobile API connectivity.

## Flutter reports an SDK mismatch

The repository expects Flutter 3.35.6 and Dart 3.9.2. Confirm `flutter --version`, switch to the pinned SDK, then run `flutter pub get`. Do not casually upgrade generated platform files and dependencies together; isolate and review SDK upgrades.

## Flutter tooling appears locked or hangs

Close other Flutter commands and IDE operations using the SDK, then retry. If a process was interrupted, inspect running Dart/Flutter processes before terminating only the stale process. Avoid deleting global Flutter caches as a first response.

## CI passes locally but fails remotely

Compare Node, pnpm, Flutter, and Docker versions; confirm the lockfiles are committed; check case-sensitive paths; and verify no test relies on local environment state, clock, port, or execution order. Reproduce the exact CI command rather than substituting an IDE action.

## Reporting a useful issue

Include:

- The failing command and exact sanitized error.
- Operating system and relevant tool versions.
- Commit identifier and whether the working tree is modified.
- `docker compose ps` status when relevant.
- What was expected and what happened.
- The smallest reproducible sequence.

Remove passwords, tokens, cookies, connection strings, customer information, and sensitive paths from every attachment.
