# Authentication and Session Security

## API

All routes are under `/api/v1`. Protected by default; health, registration, login, refresh, verification, resend, password recovery/reset, and browser login/refresh are explicitly public. Swagger is available at `/api/docs`.

| Route                            | Contract                                                                                                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/register`            | `{ fullName, email, password }`; accepts with the same generic response for new and existing email addresses.                                                        |
| `POST /auth/login`               | `{ email, password, deviceLabel?, platform? }`; returns a token pair or `{ verificationRequired, user }`. Invalid credentials and inactive accounts share one error. |
| `POST /auth/refresh`             | `{ refreshToken }`; rotates the refresh token and returns the new pair.                                                                                              |
| `POST /auth/logout`              | Revokes the bearer-authenticated current session.                                                                                                                    |
| `POST /auth/logout-all`          | Revokes every current user session.                                                                                                                                  |
| `GET /auth/me`                   | Returns the sanitized authenticated profile.                                                                                                                         |
| `POST /auth/verify-email`        | `{ token }`; consumes a single-use verification token.                                                                                                               |
| `POST /auth/resend-verification` | `{ email }`; always returns a generic accepted response.                                                                                                             |
| `POST /auth/forgot-password`     | `{ email }`; always returns a generic accepted response.                                                                                                             |
| `POST /auth/reset-password`      | `{ token, password }`; consumes the token, changes the hash, and revokes sessions atomically.                                                                        |
| `GET /auth/sessions`             | Lists only active sessions for the authenticated user.                                                                                                               |
| `DELETE /auth/sessions/:id`      | Revokes an owned session; access is denied immediately.                                                                                                              |
| `PATCH /users/me`                | Accepts `{ fullName? }`; returns a sanitized profile.                                                                                                                |

Authentication errors use the shared response envelope:

```json
{
  "error": { "code": "INVALID_CREDENTIALS", "message": "Email or password is incorrect." },
  "meta": { "requestId": "...", "timestamp": "...", "path": "/api/v1/auth/login" }
}
```

## Token and concurrency policy

- Passwords use Argon2id (`memoryCost=19456`, `timeCost=2`, `parallelism=1`). Benchmark and review parameters on production hardware before launch.
- Access JWTs are HS256, 10 minutes by default, with `sub`, `sid`, `iat`, `exp`, issuer, and audience only. The signing secret is supplied by environment/secret manager; production rejects development/placeholders.
- Refresh tokens are 32 random bytes encoded base64url. PostgreSQL stores SHA-256 hashes only. Verification and reset tokens follow the same random-token/hash pattern.
- Refresh uses a conditional current-hash update and writes the consumed hash in one transaction. Exactly one request may rotate a given token. Any later use of its consumed hash revokes the associated family and returns 401.
- Legitimate callers must single-flight refresh: the Flutter coordinator and same-process admin BFF coalesce concurrent requests. If separate clients/processes concurrently present the same refresh token, they are indistinguishable from replay; fail closed, revoke the family, and require login. No grace replay window weakens theft detection. Horizontal BFF instances can therefore force a re-login under simultaneous refresh.
- Each protected request checks the database session and user status. Logout, selected-session revocation, logout-all, and password reset invalidate access immediately; no access-token grace window is accepted. PostgreSQL availability is therefore required for authenticated requests.

## Mobile transport

Login/refresh return JSON. The refresh token is stored only through `flutter_secure_storage`; the access token stays in memory. Authenticated Dio attaches the bearer token, coalesces refreshes, and retries a request once only for GET/HEAD/OPTIONS or when the caller supplies `Idempotency-Key`. Terminal refresh failure clears local credentials. Secure-storage failures are surfaced rather than silently treated as logged-out state.

## Browser transport

The admin uses `/auth/web/login`, `/auth/web/refresh`, and `/auth/web/logout`. Nest sets access and refresh cookies as `HttpOnly`, `SameSite=Strict`, root-scoped, and `Secure` in production. A separate random readable CSRF cookie must match `X-CSRF-Token`, and the Origin must match configured CORS origins for cookie-authenticated mutations. Server-rendered admin routes forward cookies to `/auth/me`; a 401 is refreshed through a same-origin Next route. Tokens are never returned in browser JSON or stored in localStorage.

Email verification/reset URLs put the one-time token after `#`, so browsers do not send it in HTTP request targets or referrers. The browser page posts the token directly to the public API endpoint. Queue payloads are AES-GCM encrypted before Redis and decrypted only by the worker.

## Rate limits, logging, and deployment

Sensitive endpoints use atomic Redis fixed windows keyed by hashed IP and, where applicable, normalized/hashed account. Redis failure is fail-closed. The global Nest throttler is an additional process-local limit. `TRUSTED_PROXY_HOPS` defaults to zero; set it only to the exact trusted reverse-proxy hop count so IP limits cannot be spoofed via forwarded headers.

Request logs redact authorization, cookies, and `Set-Cookie`; request bodies and email-job content are not logged. Security-event rows record event type, user (when known), IP, request ID, and time without credentials or tokens.

Production requires distinct random `AUTH_JWT_SECRET` and `MAIL_QUEUE_ENCRYPTION_KEY`, HTTPS `APP_PUBLIC_URL` and CORS origins, PostgreSQL `sslmode=require` (or stricter), `rediss://` Redis, SMTP TLS, exact trusted-ingress configuration, managed secrets, and a monitored SMTP provider. Local defaults target `127.0.0.1:1025`; this repository does not provision an SMTP catcher, so configure Mailpit or another SMTP service before testing email delivery. Rate limits and queued mail require healthy Redis.

This phase does not implement organizations, membership/RBAC, email-provider delivery guarantees, WebAuthn/MFA, device attestation, or a cross-region session store. Argon2 parameters, SMTP deliverability, proxy trust, backup/retention, and production secret rotation require deployment review.
