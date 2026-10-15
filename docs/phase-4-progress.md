# Phase 4 catalog implementation status

Phase 4 is **not complete**. This document records only the implemented subset and launch gates; Phase 5 inventory work has not begun.

## Implemented

- Additive `20261013232251_phase4_catalog_core` migration adds categories, units, products, variants, attributes, and attribute values. It seeds six system units and backfills new catalog permissions for existing organization roles. Product/category/variant relationships use tenant-aware composite foreign keys; PostgreSQL enforces per-organization SKU and barcode uniqueness, one default variant per product, and nonnegative exact-decimal prices.
- NestJS exposes authenticated tenant-guarded product CRUD/archive/restore, list/search/barcode lookup, category create/update/archive, variant create/update/deactivate, units, and attribute reads/create. Mutations are audited. Simple products require a default variant; service products cannot track inventory. Product creation and default variant creation share a transaction. Archived products remain readable but are excluded from normal lists and barcode lookup.
- Flutter organization navigation exposes API-backed catalog list/search/filter/pagination, product details, create/edit, archive/restore, and category list/create/archive. All writes go to the server. No stock balance or offline-write behavior is claimed.
- Next.js `/products` provides an authenticated organization-scoped product table, search/status filter, pagination, create/edit/archive/restore, details, and category create/archive. NestJS enforces permissions; UI checks merely hide unavailable actions.

## Identifier and price policy

- SKUs and barcodes are exact, case-sensitive strings unique within one organization. A barcode is optional and is **not** assumed to be a globally registered GS1 identifier. The application does not generate GS1 identifiers. Duplicate identifiers receive HTTP 409.
- The API accepts nonnegative decimal strings with at most three fractional digits and stores them as `Decimal(19,3)`; clients must not use binary floating-point calculations for money.
- Catalog records contain no stock quantities. Phase 5 will own stock movements and balances.

## Open Phase 4 acceptance gates

- S3-compatible image storage, signed uploads, content verification, delivery, cleanup, camera/gallery/crop/compression, and primary image selection are not implemented.
- The catalog now has a `mobile_scanner` camera route for EAN-13, EAN-8, UPC-A, Code 128, and QR, with torch, manual entry, lookup, and a not-found create-product path. Android/iOS permissions are configured. Physical-device scanning, permission-denied UX, and symbology normalization have **not** been verified; the older generic shell scanner remains a placeholder.
- An Android arm64 debug APK build completed after reducing Gradle's oversized JVM heap and worker count. The APK is saved at `artifacts/histock-phase4-android-arm64-debug.apk`; disposable Flutter build intermediates were cleaned afterward to recover disk space. This validates native compilation, not camera behavior on a device or iOS compilation. The intermediate failed builds were caused by JVM memory pressure, then local disk exhaustion.
- CSV import/export, background jobs, preview, error reports, and formula-safe exports are not implemented.
- Flutter variant/attribute management and full settings/import/export screens are not implemented. The backend supports basic variant and attribute operations but not attribute-value definitions or combination uniqueness.
- Admin bulk selection/actions, image previews, and variants/import/export pages are not implemented.
- Advanced catalog filters/sorts (price, image, barcode presence, price sorting), category restore, and stable cursor pagination need completion. Current search uses bounded offset pagination and PostgreSQL trigram name index.
- The new Flutter copy is not fully localized; the full Android/iOS device and browser journeys have not been witnessed. Automated widget tests for the new screens need expansion.
- Existing Phase 3 launch gates in `docs/phase-3-acceptance.md` remain open.

Do not declare Phase 5 readiness until these requirements are addressed and verified.
