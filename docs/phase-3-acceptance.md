# Phase 3: multi-tenant SaaS and RBAC

This report distinguishes implemented and verified behavior from remaining Phase 3 work. It does not declare the full phase complete while any acceptance gate below remains open. Phase 4 product catalog work has not been started.

## Implemented architecture

- `apps/api/prisma/schema.prisma` now owns organizations, memberships, tenant-specific roles, global permission definitions, role-permission assignments, invitations, and append-only audit records. The additive migrations are `20261013182648_phase3_multitenancy`, `20261013193000_invitation_pending_uniqueness`, and `20261014090000_membership_invited_status`.
- `OrganizationsModule` exposes organization creation/list/settings, membership and ownership changes, role/permission reads, invitations, and audit reads. `TenantGuard` resolves active organization and membership from PostgreSQL on **every** scoped request; `PermissionsGuard` checks current role permissions. JWTs do not contain trusted mutable roles or tenant authorization. Sensitive mutations re-check actor membership after locking the organization row.
- Organization creation creates the owner membership and all five role assignments in one transaction. Role foreign keys include `organizationId`, preventing cross-tenant role references. A conditional unique index prevents two pending invitations for one organization and email. Invitation tokens are random, SHA-256 hashed at rest, time-limited, email-bound, rotated on resend, and single-use. Redis-backed per-actor/organization invitation throttling and BullMQ email delivery are enabled.
- Flutter uses `OrganizationApi` via authenticated Dio, Riverpod organization providers keyed by organization ID, server-verified switching, and tenant-specific provider invalidation. No tenant business records are stored in the current Drift database. The selector, onboarding, dashboard, settings, team, invitations, roles, and activity screens use live endpoints.
- The Next.js admin has protected organization and invitation-acceptance routes, a same-origin API client with CSRF header forwarding, organization switching, settings, team actions, invitation management, a role matrix, and audit view. NestJS remains the authorization authority.

## API endpoints

All paths are under `/api/v1`; all require an authenticated active session.

| Method | Path                                                              | Permission                                       |
| ------ | ----------------------------------------------------------------- | ------------------------------------------------ |
| POST   | `/organizations`                                                  | authenticated user                               |
| GET    | `/organizations`                                                  | authenticated user; lists own active memberships |
| GET    | `/organizations/:organizationId`                                  | `organization.read`                              |
| PATCH  | `/organizations/:organizationId`                                  | `organization.update`                            |
| GET    | `/organizations/:organizationId/members`                          | `members.read`                                   |
| PATCH  | `/organizations/:organizationId/members/:memberId`                | `members.update` plus ownership invariants       |
| DELETE | `/organizations/:organizationId/members/:memberId`                | `members.remove` plus ownership invariants       |
| POST   | `/organizations/:organizationId/transfer-ownership`               | active OWNER only                                |
| GET    | `/organizations/:organizationId/roles`                            | `roles.read`                                     |
| GET    | `/organizations/:organizationId/permissions`                      | `roles.read`                                     |
| POST   | `/organizations/:organizationId/invitations`                      | `members.invite`                                 |
| GET    | `/organizations/:organizationId/invitations`                      | `members.read`                                   |
| POST   | `/organizations/:organizationId/invitations/:invitationId/resend` | `members.invite` plus assignment authority       |
| DELETE | `/organizations/:organizationId/invitations/:invitationId`        | `members.invite`                                 |
| POST   | `/invitations/accept`                                             | matching authenticated email                     |
| GET    | `/organizations/:organizationId/audit-logs`                       | `audit.read`                                     |

Membership, invitation, and audit lists accept `limit` (1–100) and `offset` (nonnegative). Errors use the existing API error envelope.

## Default permission matrix

The complete keys are in `apps/api/src/modules/organizations/permissions.ts`. Roles are immutable per-organization system templates; their rows are tenant-specific rather than global so composite tenant-aware role foreign keys can be enforced.

| Role    | Organization/team                                                                        | Business operations                                     | Billing/audit           |
| ------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------- |
| OWNER   | Settings, team, role reads, ownership transfer                                           | All declared operations                                 | Subscription and audit  |
| ADMIN   | Settings and team; cannot assign/remove an owner or assign ADMIN without owner authority | All declared operations                                 | Audit, not subscription |
| MANAGER | Read organization/team/roles                                                             | Products, inventory, sales, purchases, reports          | Neither                 |
| CASHIER | Read organization                                                                        | Read products/stock, read/create sales                  | Neither                 |
| VIEWER  | Read organization                                                                        | Read-only product, stock, sales, purchase, report views | Neither                 |

Membership changes take effect on the next request without waiting for JWT expiry. No role or membership authorization cache is used. Tenant-owned reads and writes include `organizationId`; the only unscoped permission query is behind validated tenant membership and `roles.read`. Audit metadata records identifiers, role names, or changed field names—not credentials or invitation tokens.

## Verification and open gates

Backend integration tests cover cross-tenant denial, two memberships, immediate role/suspension/removal effects, cashier settings denial, administrator owner protection, email-bound and reused invitation rejection, resend token rotation, concurrent acceptance, and concurrent ownership transfer. Flutter tests cover server-validated switching, permission-aware navigation, and Arabic directionality. Re-run the commands below after any change; record actual results in the delivery message.

```sh
pnpm install --frozen-lockfile
pnpm db:migrate:deploy
pnpm check
pnpm --dir apps/api run test:integration
cd apps/mobile
flutter build apk --debug
```

Open Phase 3 gates:

- Logo **upload** is not implemented. The model reserves `logoUrl`, but no private object storage, malware/content validation, or signed upload workflow is configured; a text URL would not satisfy the requirement.
- The admin currently uses English and its existing light visual theme. Flutter's new screens contain English/French/Arabic core labels and inherit RTL/dark mode, but some validation and server error text is English. Full admin localization/dark-mode and copy review remain.
- Admin member/invitation/audit views currently show the first page even though the API paginates. Flutter activity can load more; team and invitation screens still need load-more controls.
- Browser visual verification and Android-device execution have not been performed on this machine. An APK build and widget tests do not replace those checks.
- PostgreSQL RLS is not enabled. Prisma uses a pooled application role; turning on RLS before a transaction-scoped tenant setting and least-privilege deployment role are implemented would give false assurance. Current isolation is enforced by server guards, scoped queries, composite constraints, and integration tests.
- The existing local integration tests use the local development PostgreSQL database with uniquely named disposable fixtures; CI uses an ephemeral PostgreSQL instance. A separately provisioned local test database is still recommended before broader destructive/concurrency suites.
- Hosted GitHub Actions and production email delivery cannot be claimed successful without a connected repository and SMTP deployment. The queue is exercised with a test substitute in integration tests.

Phase 4 readiness: tenant authorization boundaries are available for product catalog entities, but **do not begin Phase 4** until the remaining Phase 3 gates relevant to launch are resolved and the CI/device checks are witnessed.
