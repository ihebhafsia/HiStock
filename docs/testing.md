# Testing strategy

Testing follows risk, not only code structure. Tenant isolation, idempotency, inventory concurrency, financial totals, session rotation, migrations, and offline recovery receive deeper coverage than passive presentation code.

## Test layers

| Layer            | Scope                                                                           | Typical dependencies                   |
| ---------------- | ------------------------------------------------------------------------------- | -------------------------------------- |
| Unit             | Domain rules, value objects, state transitions, calculations, providers/widgets | In-memory fakes only                   |
| Integration      | Prisma repositories, transactions, guards, Redis/queues, Drift migrations       | Real ephemeral PostgreSQL/Redis/SQLite |
| Contract         | OpenAPI shapes, status codes, errors, decimal/time serialization                | Running API or Nest test app           |
| Component/widget | Flutter states and admin components, accessibility behavior                     | Stubbed application interfaces         |
| End-to-end       | Critical user journeys across UI, API, and data                                 | Isolated production-like stack         |
| Recovery/chaos   | Retries, crashes, duplicate messages, reconnects, dependency loss               | Controllable real services             |

Mocks are suitable at a narrow boundary. A test using mocked Prisma does not prove transactions, constraints, migrations, tenant scoping, or concurrent behavior.

## Mandatory high-risk scenarios

### Tenant isolation

- A member of organization A cannot list, read, update, reference, export, or infer organization B records.
- IDs from another tenant return the deliberate not-found/forbidden policy without existence leakage.
- Compound relationships cannot cross organizations even if application validation is bypassed.
- Background jobs and change feeds restore tenant context explicitly.

### Inventory and commercial integrity

- Concurrent sales cannot oversell when negative stock is disabled.
- Replaying the same operation creates one sale and one set of movements.
- Reusing an idempotency key with a different payload fails.
- Transaction failure leaves no partial movement, balance, audit, or change event.
- Returns and cancellations create correct compensating movements and cannot exceed the original quantity.
- Decimal totals, tax/discount rules, and rounding are tested with boundary values and TND's three-decimal convention.

### Offline synchronization

- Termination before send, during send, after server commit, and before local acknowledgement is recoverable.
- Out-of-order dependencies remain queued.
- Change pages and cursors apply atomically and can replay.
- Authentication expiry pauses safely without discarding work.
- Conflicts remain visible and never silently mutate committed stock or payments.

### Authentication

- Refresh rotation, replay detection, family revocation, expiration, and concurrent refresh are tested.
- Rate limits and generic recovery responses resist account enumeration.
- Role or membership removal takes effect without relying on stale client state.

## Fixtures and isolation

- Factories create explicit organizations and users; tests never rely on global seed order.
- Each integration test uses a transaction rollback or isolated schema/database strategy compatible with the code under test.
- Time, UUID generation, and queues are injectable where determinism matters.
- Test clocks use UTC and include organization-local day boundaries and daylight-saving zones even though Tunisia currently has no seasonal clock change.
- Fixtures contain synthetic data only.

## Migration testing

CI applies all migrations to an empty database. Before production upgrades, migrations are also tested against a sanitized schema/data shape representative of the prior release. Destructive or long-locking changes require an expand/migrate/contract plan, a rollback or roll-forward decision, and measured execution time.

## Client state coverage

Every meaningful screen supports and tests loading, populated, empty, recoverable error, unauthorized, offline/stale, and pending-sync states as applicable. Accessibility checks cover semantics, keyboard/focus on web, color contrast, text scaling, and touch targets. Arabic layouts are tested in RTL rather than only translated strings.

## Quality gates

The root commands are the local contract:

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

CI also compiles an Android debug application and smoke-tests the Docker Compose dependencies. A passing test must be reported only when the exact command actually ran successfully; skipped suites, unavailable services, and platform limitations are stated explicitly.

Phase completion requires tests added with the behavior, not deferred to a hardening phase. Flaky tests are defects: quarantine only with an owner, issue, and short expiry.

## Release evidence

For each phase, record:

- Commands and relevant tool versions.
- Passed, failed, and skipped counts.
- Migration and health-check results.
- Platforms actually exercised.
- Known limitations and follow-up owners.

Coverage percentages may expose gaps but are not a substitute for invariant and failure-path tests.
