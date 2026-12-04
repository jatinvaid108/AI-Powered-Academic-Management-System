# Classwise API contract

Authentication uses same-origin HttpOnly cookies: a 15-minute HS256 access JWT at `cw_access` (path `/api`) and an opaque, hashed, seven-day refresh token at `cw_refresh` (path `/api/auth`). `cw_csrf` is a readable SameSite=Strict double-submit value. Cookies are host-only, `SameSite=Strict`, and Secure in production. Browser mutation requests to authentication endpoints require `Origin` exactly equal to `APP_ORIGIN`; cookie-authenticated mutations also require `X-CSRF-Token` equal to `cw_csrf`. The proposed Netlify same-origin proxy remains unverified.

This document records implemented backend behavior. The common prefix is `/api`.

## GET /api/health

Public readiness check. Returns `200` with `{"status":"ready"}` when Mongoose reports an active connection, or `503` with `{"status":"unavailable"}` otherwise. Responses use `Cache-Control: no-store`. It does not test AI, email, or expose database details. The server starts listening only after its initial database connection succeeds.

## Errors

Errors use `{"error":{"code":"...","message":"..."}}`. Unknown paths return `404 NOT_FOUND`, malformed JSON returns `400 INVALID_JSON`, oversized JSON returns `413 BODY_TOO_LARGE`, unsupported JSON encoding returns `415 UNSUPPORTED_ENCODING`, and unexpected errors return `500 INTERNAL_ERROR`. Rate limits can return `429 RATE_LIMITED`.

## Authentication endpoints

All responses below use `Cache-Control: private, no-store` where they expose authentication state. User objects contain only `id`, `name`, `email`, `role`, and nullable `schoolId`.

| Endpoint | Contract |
| --- | --- |
| `POST /api/auth/login` | Exact-origin JSON `{email,password}`. Sets all session cookies and returns `200 {user}`. Unknown account, bad password, disabled account and suspended school return identical `401 INVALID_CREDENTIALS`. Limited to five attempts per 15 minutes per in-memory limiter key. |
| `GET /api/auth/me` | Requires a valid access cookie, active session/account and active school where applicable. Returns `200 {user}`, otherwise `401 INVALID_SESSION`. |
| `GET /api/auth/csrf` | Exact-origin authenticated request. Returns the current `{csrfToken}` for clients that cannot read the cookie directly. |
| `POST /api/auth/refresh` | Exact origin plus refresh cookie and matching CSRF header. Atomically consumes and replaces the refresh token; returns `200 {user}` with renewed cookies. Reuse, expiry or invalidity returns `401 INVALID_SESSION`, clears cookies and revokes the refresh family on detected reuse. Clients must make this a single-flight operation. |
| `POST /api/auth/logout` | Exact origin plus matching CSRF header when a known refresh session is supplied. Revokes it and clears cookies with `204`; unknown sessions still clear local cookies. |
| `POST /api/auth/activate` | Exact-origin JSON `{token,password}`. Consumes a valid single-use activation token and returns `200 {user}`. Invalid, expired or reused link is `400 INVALID_OR_EXPIRED_TOKEN`. |
| `POST /api/auth/forgot-password` | Exact-origin JSON `{email}`. Always returns `202` with the same neutral message. It stores a one-hour hashed token for an eligible active account; delivery is disabled unless an injected test adapter is used. Limited to three attempts per 15 minutes. |
| `POST /api/auth/reset-password` | Exact-origin JSON `{token,password}`. Single-use reset; returns `200 {user}` and revokes all user sessions. Invalid/expired/reused link is `400 INVALID_OR_EXPIRED_TOKEN`. |
| `POST /api/auth/change-password` | Exact origin, valid access cookie and CSRF header; JSON `{currentPassword,newPassword}`. Returns `200 {user}`, clears the caller cookies and revokes all sessions. Current-password mismatch is `401 INVALID_CREDENTIALS`. |

Passwords must be 12-64 Unicode characters and at most 72 UTF-8 bytes. Input validation failures are `400 INVALID_REQUEST`; CSRF and origin failures are `403 CSRF_FAILED` / `403 INVALID_ORIGIN`. There is no public signup, Super Admin registration API or student authentication API.

## POST /api/demo-requests

Public JSON submission. Required header `Idempotency-Key` is a randomly generated UUID v4; reuse it for retries of the same submission, and use a new key for a new request. A reused key returns `409 DUPLICATE_SUBMISSION` without revealing inquiry contents. Following an uncertain first response, 409 indicates that the key was already stored; it does not verify that a changed payload matched the original. Keep the original key and payload together. This guarantee requires the documented unique database index; the endpoint returns 503 rather than write when that index is missing.

Required trimmed strings: `fullName` (1–120 characters), `workEmail` (valid email, at most 254 characters), `institutionName` (1–160), and `requesterRole` (1–120). Optional trimmed strings: `schoolSizeRange` (at most 80) and `priorities` (at most 1000); empty optional strings are omitted. Unknown fields are rejected. Role and school-size option sets are not yet approved, so these are bounded strings. Use synthetic data for development and tests.

After persistence, returns `201` with `{"message":"Request received"}` and `Cache-Control: no-store`; no email delivery is implied. Returns `400 INVALID_REQUEST` for invalid input or key, `503 SERVICE_UNAVAILABLE` for persistence/index failure, and `429 RATE_LIMITED` after five requests per 15 minutes per in-memory limiter key. No public read/list endpoint exists. Real database behavior, indexes, and deployment proxy rate-limiting remain unverified.
