# Classwise API contract

B3.2 adds internal models and security utilities only. No authentication endpoints or session contracts are implemented; activation, recovery, cookie and refresh policies remain open.

This document records implemented backend behavior. The common prefix is `/api`.

## GET /api/health

Public readiness check. Returns `200` with `{"status":"ready"}` when Mongoose reports an active connection, or `503` with `{"status":"unavailable"}` otherwise. Responses use `Cache-Control: no-store`. It does not test AI, email, or expose database details. The server starts listening only after its initial database connection succeeds.

## Errors

Errors use `{"error":{"code":"...","message":"..."}}`. Unknown paths return `404 NOT_FOUND`, malformed JSON returns `400 INVALID_JSON`, oversized JSON returns `413 BODY_TOO_LARGE`, unsupported JSON encoding returns `415 UNSUPPORTED_ENCODING`, and unexpected errors return `500 INTERNAL_ERROR`. Rate limits can return `429 RATE_LIMITED`.

## POST /api/demo-requests

Public JSON submission. Required header `Idempotency-Key` is a randomly generated UUID v4; reuse it for retries of the same submission, and use a new key for a new request. A reused key returns `409 DUPLICATE_SUBMISSION` without revealing inquiry contents. Following an uncertain first response, 409 indicates that the key was already stored; it does not verify that a changed payload matched the original. Keep the original key and payload together. This guarantee requires the documented unique database index; the endpoint returns 503 rather than write when that index is missing.

Required trimmed strings: `fullName` (1–120 characters), `workEmail` (valid email, at most 254 characters), `institutionName` (1–160), and `requesterRole` (1–120). Optional trimmed strings: `schoolSizeRange` (at most 80) and `priorities` (at most 1000); empty optional strings are omitted. Unknown fields are rejected. Role and school-size option sets are not yet approved, so these are bounded strings. Use synthetic data for development and tests.

After persistence, returns `201` with `{"message":"Request received"}` and `Cache-Control: no-store`; no email delivery is implied. Returns `400 INVALID_REQUEST` for invalid input or key, `503 SERVICE_UNAVAILABLE` for persistence/index failure, and `429 RATE_LIMITED` after five requests per 15 minutes per in-memory limiter key. No public read/list endpoint exists. Real database behavior, indexes, and deployment proxy rate-limiting remain unverified.
