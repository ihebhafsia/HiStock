# Offline synchronization strategy

Offline support is an explicit consistency workflow, not an HTTP cache. PostgreSQL remains authoritative; mobile SQLite contains a recoverable working set, durable pending operations, server acknowledgements, and a change cursor.

## Local model

The mobile database separates:

- Cached server entities with server revision/cursor metadata.
- Locally composed documents and their visible synchronization state.
- An append-only outbox of operations with dependencies and retry metadata.
- A small inbox/checkpoint area for atomic change-feed application.

Sensitive local data is minimized. Refresh credentials live in platform secure storage, not ordinary SQLite rows. Database encryption requirements must be decided from the device threat model before pilot release.

## Operation lifecycle

```text
DRAFT -> QUEUED -> SENDING -> ACKNOWLEDGED
                    |   |
                    |   +-> CONFLICT
                    +-----> RETRYABLE_FAILURE -> QUEUED
                    +-----> PERMANENT_FAILURE
```

- `DRAFT` is editable and has not entered synchronization.
- `QUEUED` has a durable client-generated operation UUID.
- `SENDING` is a lease, not proof of server commitment; a crash can safely replay it.
- `ACKNOWLEDGED` contains the stable server result and commit metadata.
- `CONFLICT` requires explicit resolution or a domain-specific compensating action.
- A retryable failure records attempt count, last safe error code, and next attempt time.
- A permanent failure stays visible and never silently disappears.

User-facing labels distinguish **Pending**, **Synchronizing**, **Confirmed**, and **Needs attention**. A queued sale is never called completed or synchronized.

## Push protocol

1. The client commits the local document and outbox row in one SQLite transaction.
2. The worker selects dependency-satisfied operations in stable order and takes a short local lease.
3. It sends the operation UUID, device ID, schema version, base revisions where relevant, and command payload.
4. The API authenticates the user/device, derives tenant membership, validates entitlements and permissions, and claims the idempotency key.
5. The domain command commits authoritative state, immutable movements, audit/change events, and the stable operation result in one PostgreSQL transaction.
6. The client atomically applies the acknowledgement and authoritative entity revisions.
7. Timeouts after sending are treated as unknown outcomes and replayed with the same key.

Independent operations may be batched for transport efficiency, but each operation receives its own deterministic outcome. Dependencies such as “create customer before offline sale references it” are explicit IDs, not assumed timing.

## Pull protocol

The client requests changes after an opaque cursor. The server returns an ordered page and the next cursor. Applying a page and advancing the local cursor occur in one SQLite transaction. If that transaction fails, the same page can be safely fetched again.

Change events include the tenant, entity type and ID, operation kind, authoritative revision, and enough payload or fetch reference to update the cache. Retention and full-resync policy must be defined before enabling long-offline clients.

## Conflicts

Automatic merge is limited to fields with safe, documented semantics. Last-write-wins is not used for stock, sale completion, returns, payments, document numbers, or permission changes.

Examples:

- If remaining stock was sold by another device, an offline sale may be rejected under a no-negative-stock policy. The cashier sees the affected items and available resolution actions.
- Concurrent descriptive edits may be resolved by field-level rules or user choice when no financial or stock invariant is involved.
- A deleted/archived referenced entity produces a stable conflict code rather than a foreign-key or generic server error.
- Retrying an already committed operation returns the original acknowledgement.

## Retry policy

Retry network errors, timeouts, `429`, and safe `5xx` outcomes with exponential backoff, jitter, and a cap. Honor `Retry-After`. Do not blindly retry authentication failures, validation errors, permission denials, or semantic conflicts. Connectivity indicators are hints; a real request outcome controls state.

## Recovery and observability

- App termination at every transition must be recoverable without duplication.
- Leases expire so abandoned `SENDING` operations return to the queue.
- Sign-out with pending work requires an explicit product policy; never discard it silently.
- Sync logs contain operation IDs, device IDs, attempt counts, safe error codes, and timings, but no tokens or sensitive payloads.
- Support can export a redacted diagnostic summary with user consent.

The sync protocol is designed in Phase 1, implemented in Phase 9, and must not be represented as functional before its end-to-end and recovery tests pass.
