# API conventions

## Transport and versioning

- Production traffic uses HTTPS only.
- Public routes are rooted at `/api/v1` and documented by generated OpenAPI.
- Breaking request or response changes require a new major path. Additive fields are non-breaking.
- JSON uses UTF-8 and `camelCase` property names.
- Clients send `Accept: application/json`; write requests send `Content-Type: application/json`.
- Every response carries a request/correlation ID, also present in structured logs.

Phase 1 exposes:

- `GET /api/v1/health/live`: process liveness; no dependency checks.
- `GET /api/v1/health/ready`: readiness, including required dependency checks.
- `GET /api/v1/health`: concise aggregate health endpoint required by local acceptance.

Health responses disclose no credentials, internal hostnames, stack traces, or database details.

## Resource representation

- Identifiers are canonical UUID strings.
- Instants use ISO 8601 UTC values, for example `2026-10-12T15:30:00.000Z`.
- Calendar dates use `YYYY-MM-DD` and are interpreted only in a documented business time zone.
- Currency uses ISO 4217 codes such as `TND`.
- Decimal money and quantities are JSON strings, for example `"1250.500"`; they are never JSON floating-point numbers.
- Nullable values use explicit `null`; absent fields in `PATCH` mean “unchanged.”
- Enum values are stable uppercase snake case unless an endpoint explicitly documents otherwise.

Successful single-resource responses return the resource directly. Creation returns `201 Created` with a `Location` header. Deletion of a truly deletable resource returns `204 No Content`. Financial and inventory history normally use archival or compensating commands rather than deletion.

## Collection queries

Collections use cursor pagination:

```json
{
  "items": [],
  "page": {
    "nextCursor": null,
    "hasMore": false
  }
}
```

- `limit` has a documented default and a server-enforced maximum.
- `cursor` is opaque; clients must not parse it.
- Filters use explicit query parameters rather than arbitrary query languages.
- Sort fields are allow-listed. Stable ordering includes a unique tie-breaker.
- Search terms are length-limited and normalized by the server.

## Errors

Errors use `application/problem+json`, based on RFC 9457, with stable machine codes:

```json
{
  "type": "https://docs.histock.example/problems/validation",
  "title": "Request validation failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/products",
  "code": "VALIDATION_FAILED",
  "requestId": "01J...",
  "errors": [
    {
      "path": "variants.0.sku",
      "code": "DUPLICATE_SKU",
      "message": "The SKU is already in use."
    }
  ]
}
```

Expected status codes include `400` malformed input, `401` missing/invalid authentication, `403` authenticated but unauthorized, `404` absent or deliberately concealed tenant resource, `409` state/idempotency conflict, `422` semantic validation, `429` rate limited, and `503` temporarily unavailable.

Production errors never include stack traces, SQL, secrets, or sensitive existence details.

## Authentication and tenant selection

Mobile protected routes use `Authorization: Bearer <access-token>`. The Next.js admin uses separate `auth/web/login`, `auth/web/refresh`, and `auth/web/logout` endpoints with HttpOnly cookies and double-submit CSRF validation; JavaScript never receives either token. A client may supply an organization selector, such as `X-Organization-Id`, only to select among the caller's active memberships. The server derives trusted tenant context after validating that membership and role; it never trusts the header by itself.

Authorization is permission-based at the application boundary and rechecked for every command. A route being hidden in the UI is not authorization.

## Idempotent commands

Every retryable write that can create financial, stock, payment, or document effects requires an `Idempotency-Key` UUID or an equivalent documented operation ID.

- Scope keys by organization and operation kind, and by device where applicable.
- Persist a request fingerprint, status, and stable response in the same transaction as business effects.
- Repeating the same key and equivalent request returns the original result.
- Reusing a key with a different request returns `409 IDEMPOTENCY_KEY_REUSED`.
- Do not expire keys while the corresponding business document remains capable of harmful duplication.

Concurrency conflicts use an aggregate version, conditional command, or domain-specific transition check. Last-write-wins is forbidden for inventory, completed commercial documents, and payments.

## Validation and limits

All input is validated at the transport boundary, including nested objects, enum values, lengths, numeric scale, dates, and unknown fields. The domain validates business invariants again. Request body limits, upload limits, timeouts, and rate limits are explicit per route class.

## OpenAPI compatibility

OpenAPI is generated from the running API and checked in CI for validity. Client generation may consume the contract, but generated types do not replace runtime validation. Contract tests protect status codes, error shapes, decimals, pagination, and backward-compatible fields.
