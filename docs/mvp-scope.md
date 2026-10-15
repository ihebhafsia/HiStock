# MVP scope

## Product outcome

The first commercial MVP lets a single-location business reliably answer: what do I stock, how much is available, what did I buy or sell, who owes what, and what needs attention today? It must remain usable during temporary connectivity loss and must never represent uncommitted work as synchronized.

## In scope

### Organization and access

- Email/password authentication, secure sessions, and password recovery.
- One or more organizations per user with validated active membership.
- Owner, manager, and cashier roles with explicit permissions.
- One stock location per organization, organization currency, time zone, and language settings.

### Catalog and inventory

- Categories, products, variants, SKU, optional barcode, unit, cost, and sale price.
- Initial stock, adjustments, counts, immutable movements, and materialized balances.
- Configurable negative-stock policy and low-stock thresholds.
- Barcode search and mobile scanning.

### Commercial workflows

- Customers and suppliers with contact details and transaction history.
- Draft and completed sales with item-level quantities, prices, discounts, and returns.
- Draft and received purchases with supplier costs and purchase returns.
- Cash and manually recorded payments, balances, receipts, and simple invoices.
- Cancellation and return flows that compensate with new records rather than deleting history.

### Insight and operations

- Today's sales, outstanding balances, low stock, top products, basic margin estimates, and inventory valuation.
- Audit events for sensitive changes.
- Local notifications and an explicit synchronization status.
- Offline catalog access and queued sales/stock operations with conflicts surfaced to staff.
- French, Arabic, and English localization architecture, including RTL support.

### Commercial administration

- Starter and Pro entitlements represented in the data model.
- Manual subscription activation and bank-transfer recording for pilot customers.
- A small owner-facing web portal for team, settings, catalog oversight, and reporting.

## Explicitly out of scope

- Multi-warehouse transfers and complex replenishment networks.
- General ledger, payroll, tax filing, or a claim of statutory accounting compliance.
- Automated Tunisian e-invoicing compliance until requirements are verified professionally.
- AI forecasting, reorder optimization, or OCR invoice capture.
- E-commerce, marketplace, payment-gateway, and accounting integrations.
- Manufacturing, bills of materials, lots/serials, expiry tracking, and advanced units of measure.
- Fully customizable workflows, reports, or invoice designers.
- Microservices or per-tenant databases.

These exclusions prevent a broad but unreliable product. They may be reconsidered only after pilot evidence and the foundational invariants are stable.

## Pilot success measures

- Interview at least 10 businesses in one initial niche.
- Recruit 3 serious pilot candidates and convert 1–2 to paid usage.
- A trained cashier can add a product and complete a basic sale without assistance.
- No duplicate committed sale or stock movement under network retries.
- No tenant-isolation finding in automated or manual tests.
- Pilot businesses can reconcile sample stock counts and sales totals to source records.
- Offline work clearly reports pending, confirmed, and rejected states.

## MVP completion gate

The MVP is not complete merely because all screens exist. Completion requires production-like migrations, authorization, tenant isolation, transactional inventory, observable background work, tested offline recovery, backup/restore evidence, and successful use by a pilot business with real workflows.
