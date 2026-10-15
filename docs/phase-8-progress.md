# Phase 8 progress (2026-10-15)

Phase 8 is **partially implemented, not accepted or production-ready**. Earlier phases also have open acceptance work; see the Phase 5–7 progress notes.

Implemented in this pass:

- Additive PostgreSQL/Prisma purchase-order, order-item, goods-receipt, receipt-item, supplier-return metadata, approval, supplier-product, reorder-rule, and recommendation models. Tenant-aware foreign keys, quantity/money checks, uniqueness, and purchasing permission backfill are in the migration.
- Purchase-order draft creation with validated active supplier, location, and variants; exact-decimal line totals, discounts, and user-entered tax rates; no stock increase at order creation.
- Draft notes/date update with optimistic version, and guarded submit/approve/reject/mark-ordered/cancel transitions with audit/outbox entries.
- Direct posting of full or partial goods receipts. Posting locks the order row, enforces accepted-quantity limits, uses an organization-scoped idempotency key, and creates the receipt, stock movements/balances, audit, and outbox records in one transaction. Rejected goods do not enter sellable stock. Accepted quantity, rather than physically delivered rejected quantity, determines outstanding order quantity.
- Rule-based reorder settings, supplier-product settings, and recommendation generation from actual on-hand plus approved/ordered incoming quantities minus posted accepted quantities. This is not AI forecasting.
- The Phase 8 migration applied on the local development database. A fresh disposable PostgreSQL database accepted all 11 migrations and passed one end-to-end purchase/receipt test. That test covered order creation without stock changes, approval, partial receipt, accepted-only stock posting, idempotent retry, and over-receipt rejection. The temporary database was dropped after the test.
- Unit tests cover tenant scope, receipt-key conflict, invalid reorder settings, and incoming-stock recommendation arithmetic.
- An integration run exposed a Phase 6 supplier-contact creation bug; the contact write was fixed before the successful Phase 8 test.

Not implemented: supplier-return workflow, purchase-order item editing, explicit receipt drafts, recommendation-to-order conversion, stale recommendation retirement, purchase PDFs/email, BullMQ outbox delivery, richer purchasing analytics, Flutter purchasing screens, and Next.js purchasing administration. Tax rates are user-entered and **not** verified for Tunisian legal compliance. No external supplier integration or payment processing exists.

The concurrent-receiving test case has been added but **not run**: automatic approval review hit a usage limit before its test command executed. Its result must not be counted as passed. Run `node apps/api/scripts/run-phase8-integration.cjs` when tool approval is available, then rerun API typecheck, lint, unit tests, and build. Do not use this slice for commercial purchasing until the missing flows and concurrency tests pass.
