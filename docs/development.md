# Development Guide

This is the short start guide for the Phase 1 monorepo. See [development setup](development-setup.md) for detailed troubleshooting and platform-specific notes.

## Required tools

- Git 2.40+
- Node.js 22.11.0 and pnpm 10.28.2
- Flutter 3.35.6 with Dart 3.9.2
- Docker Desktop or Docker Engine with Compose v2
- Android Studio and Android SDK for Android development; macOS and Xcode for iOS builds

The Node and pnpm versions are pinned by the repository. Flutter dependencies are locked in `apps/mobile/pubspec.lock`.

## First-time setup

From the repository root, create `.env` from `.env.example` and replace both local password placeholders. Keep each password consistent with its connection URL. Do not commit `.env`.

```sh
pnpm setup
```

## Start the applications

Start the API, admin, local mail inbox, and Flutter Chrome together:

```sh
pnpm dev
```

Press Ctrl+C to stop managed app processes. PostgreSQL and Redis data volumes remain. For an Android emulator, start the emulator in Android Studio first and run:

```sh
pnpm dev:android
```

Chrome uses `http://localhost:${PORT}/api/v1` and Android emulators use `10.0.2.2` with the same configured API port. Physical devices require the development machine's LAN address and a trusted network. Use `pnpm dev:api`, `pnpm dev:admin`, or `pnpm dev:flutter` only when running components separately.

For a physical Android phone on the same Wi-Fi, use your computer's current LAN IPv4 address in the build URL. For example, when port 3001 is occupied, start the API in PowerShell with `$env:PORT='3002'; pnpm.cmd --dir apps/api run dev`, then build from `apps/mobile` with `flutter build apk --debug --target-platform android-arm64 --dart-define=HISTOCK_API_BASE_URL=http://YOUR_LAN_IP:3002/api/v1`. Rebuild if the IP or port changes. Keep the API running while testing. This HTTP setup is development-only; production requires HTTPS.

For local sign-up verification without an email provider, `pnpm dev` starts the local mail inbox automatically when loopback SMTP is configured. Open `http://127.0.0.1:8025` on the computer and refresh to view the captured verification email. The inbox binds only to loopback, keeps messages in memory, and never delivers real email. Public sign-up passwords still require at least 12 characters.

The verification link opens the admin app at the configured `ADMIN_PORT`. If ports 3000 and 3001 are occupied, set `ADMIN_PORT=3003` and `PORT=3002` in the ignored `.env`; `pnpm dev` passes matching URLs to all applications. On PowerShell systems that block `pnpm.ps1`, use `pnpm.cmd dev`.

To use the two optional `.env` test accounts, run `pnpm.cmd --dir apps/api run test:accounts:seed` against the local loopback database. This creates verified development-only accounts without changing existing passwords; it accepts the configured 8-character local test passwords but never changes the public sign-up rule. Do not reuse those passwords in a deployed environment.

The supervisor prints the actual admin, API, and Flutter URLs after startup. The API readiness endpoint is `http://localhost:${PORT}/api/v1/health`.

## Check and stop

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm infra:down
```

`pnpm infra:down` preserves local database volumes. Use `docker compose down --volumes` only when intentionally deleting local data.
