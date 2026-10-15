# Security model

## Security objectives

HiStock must protect credentials, tenant isolation, inventory integrity, commercial records, customer contact data, and availability. Security is enforced at every server-side trust boundary; a mobile or web client is always untrusted.

## Identity and sessions

- Normalize email addresses consistently and verify ownership before sensitive use.
- Hash passwords with Argon2id using parameters benchmarked on production hardware and reviewed periodically.
- Use short-lived signed access tokens with narrow claims. Do not embed mutable permissions as the only authorization source.
- Store only hashes of opaque refresh tokens. Rotate on every use, detect reuse, revoke the session family on replay, and expose device/session revocation.
- Keep mobile access tokens in memory and refresh credentials in platform secure storage. The admin uses Nest-issued `HttpOnly`, `SameSite=Strict` access/refresh cookies, a double-submit CSRF token, and server-side session verification.
- Check active session and user status on every protected request so logout and password-reset revocation take effect immediately.
- Keep access tokens short-lived (10 minutes by default), pin JWT verification to HS256, and validate issuer and audience.
- Store token hashes only; queue verification/reset mail with AES-GCM-encrypted Redis job payloads and deliver through configured SMTP/TLS.
- Apply rate limits and abuse monitoring to login, registration, password recovery, invitation, and token endpoints.
- Require recent authentication for high-impact account or subscription changes.

## Multi-tenant authorization

1. Authenticate the principal and active session.
2. Resolve the requested organization only through an active membership.
3. Build trusted tenant context on the server.
4. Check the permission and resource state in the application service.
5. Scope every persistence query by organization.
6. Use composite foreign keys/unique constraints where possible to prevent cross-tenant references.
7. Test denial paths and cross-organization identifiers for every business module.

PostgreSQL row-level security can add defense in depth after connection-pool context handling and tests are reliable. It must fail closed and cannot replace application authorization.

## Input, output, and transport

- Validate and strip/reject unknown input at API boundaries; validate business invariants in domain code.
- Parameterize all database access through Prisma or reviewed queries.
- Encode output for its rendering context. Avoid rendering user-provided HTML.
- Restrict CORS to configured origins and methods. CORS is not an authentication control.
- Use TLS externally, secure headers on web responses, and explicit request/upload size limits.
- Generate documents in isolated, resource-limited workers when untrusted content is involved.
- Object storage uses private buckets, least-privilege identities, short-lived signed access, and validated content types.

## Secrets and configuration

- Commit templates only. `.env`, credentials, keys, dumps, and customer exports are ignored.
- Production secrets come from a managed secret store and are independently rotatable.
- Use separate credentials per environment and service; never reuse local or CI credentials in production.
- Fail startup when required configuration is absent or invalid.
- Redact authorization headers, cookies, passwords, tokens, connection strings, and sensitive contact fields from logs and telemetry.

The local Compose file binds data services to loopback and requires passwords. It is not production infrastructure.

## Data integrity and privacy

- Encrypt data in transit and use encrypted managed storage at rest in production.
- Minimize collected personal data and define retention/deletion policies before launch.
- Keep stock movements, posted documents, payment history, and security audit events append-only or corrected through explicit compensating records.
- Treat exports and backups as sensitive. Encrypt them, restrict access, monitor retrieval, and define expiration.
- Establish backup frequency, recovery point/time objectives, and recurring restore drills before paid pilots.

## Audit and observability

Audit authentication changes, membership/role changes, exports, subscription overrides, stock adjustments, posted/cancelled commercial documents, payments, and security-sensitive settings. Capture actor, tenant, action, target, result, UTC time, request ID, and safe metadata. Do not store secret values or full sensitive payloads.

Structured logs and traces must support incident investigation without becoming a shadow customer database. Access to production telemetry is least-privilege and audited.

## Delivery controls

- Require formatting, lint, type checks, tests, builds, and migration review in CI.
- Lock dependencies and container patch versions; automate update visibility and review release notes before upgrades.
- Scan dependencies, containers, and source for known vulnerabilities and leaked secrets before production release.
- Generate an SBOM and sign release artifacts in the production-hardening phase.
- Protect the main branch, require reviewed pull requests, and restrict deployment credentials to environments.

## Incident baseline

Before a paid pilot, document owners and steps for credential leakage, suspected tenant crossover, malicious account activity, lost/stolen devices, corrupted stock results, and service/data loss. Preserve evidence, contain access, communicate factually, restore from tested procedures, and record follow-up actions.

Security or privacy claims must reflect implemented, tested controls rather than this design document alone.
