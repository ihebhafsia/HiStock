# Domain model and invariants

This document is the conceptual model. Prisma migrations are the executable schema and must preserve these boundaries.

## Core relationships

```mermaid
erDiagram
  USER ||--o{ MEMBERSHIP : has
  ORGANIZATION ||--o{ MEMBERSHIP : grants
  ORGANIZATION ||--o{ LOCATION : owns
  ORGANIZATION ||--o{ PRODUCT : owns
  PRODUCT ||--|{ PRODUCT_VARIANT : contains
  PRODUCT_VARIANT ||--o{ STOCK_BALANCE : projects
  LOCATION ||--o{ STOCK_BALANCE : holds
  PRODUCT_VARIANT ||--o{ STOCK_MOVEMENT : records
  LOCATION ||--o{ STOCK_MOVEMENT : records
  ORGANIZATION ||--o{ CONTACT : owns
  CONTACT o|--o{ SALE : customer
  SALE ||--|{ SALE_ITEM : contains
  CONTACT o|--o{ PURCHASE : supplier
  PURCHASE ||--|{ PURCHASE_ITEM : contains
  SALE ||--o{ PAYMENT_ALLOCATION : settled_by
  PAYMENT ||--o{ PAYMENT_ALLOCATION : allocates
  ORGANIZATION ||--o{ SYNC_OPERATION : accepts
  ORGANIZATION ||--o{ AUDIT_LOG : records
```

## Entity ownership

| Area       | Primary entities                              | Important constraints                                                          |
| ---------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| Identity   | `User`, `Session`                             | Globally normalized unique email; refresh token material stored only as a hash |
| Tenancy    | `Organization`, `Membership`, `Location`      | Unique user membership per organization; one MVP default location              |
| Catalog    | `Category`, `Product`, `ProductVariant`       | SKU unique per organization; barcode indexed and uniqueness policy explicit    |
| Inventory  | `StockMovement`, `StockBalance`, `StockCount` | Movements immutable; one balance per organization/variant/location             |
| Contacts   | `Contact`                                     | Customer/supplier roles may coexist; business-owned and tenant scoped          |
| Sales      | `Sale`, `SaleItem`, `SaleReturn`              | Stable document totals and status transitions; completion is idempotent        |
| Purchasing | `Purchase`, `PurchaseItem`, `PurchaseReturn`  | Receipt, not draft creation, affects stock                                     |
| Money      | `Payment`, `PaymentAllocation`                | Allocation total cannot exceed payment or target outstanding amount            |
| Documents  | `Document`, `DocumentSequence`                | Number allocation is atomic and unique per organization/type/period            |
| SaaS       | `Plan`, `Subscription`, `Entitlement`         | Server-enforced capability and usage limits                                    |
| Sync       | `Device`, `SyncOperation`, `ChangeEvent`      | Operation ID unique per organization/device; monotonic change cursor           |
| Security   | `AuditLog`                                    | Append-only actor, action, target, time, and safe metadata                     |

## Global rules

1. Business-owned rows carry a non-null `organizationId` UUID.
2. A relationship between business rows includes organization identity in its constraint or is verified transactionally; cross-tenant references are impossible.
3. Records referenced by financial or stock history are archived, not hard-deleted.
4. Persist UTC timestamps and organization-local calendar context where reporting requires it.
5. Monetary and quantity values use exact arithmetic. They are strings at JSON boundaries, never JavaScript or Dart binary floating-point calculations.
6. Mutable aggregates carry a version or updated cursor for conflict detection.
7. State transitions are enumerated and validated; clients cannot assign arbitrary final states.
8. Audit events are written in the same transaction as sensitive changes whenever feasible.

## Inventory invariant

For a given organization, variant, and location, the committed balance equals the sum of committed stock movement deltas through the same logical point in time.

A stock-changing command must, inside one PostgreSQL transaction:

1. Claim or load its tenant-scoped idempotency record.
2. Lock or conditionally update the relevant balance rows in a deterministic order.
3. Validate authorization, status, quantity, and negative-stock policy.
4. Append one or more immutable movement rows.
5. Atomically update balance projections and versions.
6. Append the audit event and any change-feed events.
7. Store the stable operation result before commit.

Retries return the stored result. A cancellation or return appends compensating movements; it never edits or deletes the original ledger entry.

## Sales and purchasing states

- A sale progresses through `DRAFT -> PENDING_SYNC -> COMPLETED`, or to `REJECTED`/`CANCELLED` through an allowed command. Only completion affects stock and receivables.
- A purchase progresses through `DRAFT -> ORDERED -> PARTIALLY_RECEIVED/RECEIVED`. Receipt affects stock; draft creation does not.
- Returns refer to original items and quantities, enforce remaining returnable quantity, and create compensating stock and financial records.
- Posted/completed commercial documents are immutable except through explicit corrective workflows.

Exact state names may evolve in implementation, but equivalent transition safety is mandatory.

## Tenant query rule

Tenant context comes from an authenticated user and active membership. A client organization selector can choose among memberships but cannot establish access. Every repository method that reads or writes business data requires trusted tenant context. PostgreSQL row-level security may add defense in depth after transaction-scoped context and isolation tests are proven; it does not replace service authorization.
