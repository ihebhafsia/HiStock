# Local infrastructure

The root `compose.yaml` supplies development-only PostgreSQL and Redis instances. Both images are pinned to explicit patch and Alpine versions, persist data in named volumes, expose ports only on loopback, require passwords, and publish health checks.

This Compose topology is not a production deployment definition. Production environments must use managed or independently hardened services with encrypted transport, private networking, managed secrets, monitored backups, point-in-time recovery, and tested restore procedures.

## Operations

Run all commands from the repository root:

```sh
pnpm infra:check
pnpm infra:up
pnpm infra:logs
pnpm infra:down
```

`docker compose down` preserves the named volumes. Adding `--volumes` irreversibly removes local database and Redis data; only do that when a full local reset is intentional.

The checked-in `.env.example` contains placeholders, not credentials. Copy it to `.env`, create unique local passwords, and keep the resulting file untracked. When changing the database or Redis password, update the corresponding connection URL in the same file.
