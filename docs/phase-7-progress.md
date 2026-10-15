# Phase 7 progress (2026-10-15)

Phase 7 is **partially implemented, not accepted or production-ready**. Phase 5 and Phase 6 still have open acceptance items.

Implemented in this pass:

- Additive Prisma models for sales, sale items/payments, returns/refunds, POS carts, and receipt metadata; tenant-aware composite foreign keys and key uniqueness.
- Additive local migration with money/quantity checks and RBAC permission backfill. Local migration status reports up to date.
- Server-side persisted POS carts, add/update/remove items, current-price quotes, idempotent full-payment checkout, sales list/detail.
- Checkout posts sale, immutable snapshots, payment record, stock movement, balance change, outbox entry, and audit entry in one Prisma transaction. Inventory stock posting now accepts the checkout transaction; deterministic variant ordering and row locks guard stock deduction.
- External card/bank payments are **only manually recorded**, not processed or verified.
- Schema validation, API typecheck, lint, build, and 23 unit tests pass. Two new unit tests cover server-price quoting and idempotency-key conflict.

Deliberate limitations: no configured tax or discount engine exists, so the quote/checkout uses zero tax and discount; mixed currencies and partial payments are rejected. No cash-change flow is implemented. No offline checkout is implemented.

Still missing: return/refund posting APIs, void workflow, receipt rendering/worker/download, outbox delivery worker, sales analytics, barcode-specific cart endpoint, customer changes on an existing cart, Flutter POS, Next.js sales administration, and dedicated PostgreSQL concurrency/rollback/tenant-isolation integration tests. The schema includes future return and receipt tables but these workflows are **not implemented**. Do not process real commercial sales until these gaps and earlier-phase prerequisites are closed and verified.
