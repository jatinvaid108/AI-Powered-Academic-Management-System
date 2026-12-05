# Classwise API contract

Authentication uses same-origin HttpOnly cookies: a 15-minute HS256 access JWT at `cw_access` (path `/api`) and an opaque, hashed, seven-day refresh token at `cw_refresh` (path `/api/auth`). `cw_csrf` is a readable SameSite=Strict double-submit value. Cookies are host-only, `SameSite=Strict`, and Secure in production. Browser mutation requests to authentication endpoints require `Origin` exactly equal to `APP_ORIGIN`; cookie-authenticated mutations also require `X-CSRF-Token` equal to `cw_csrf`. The proposed Netlify same-origin proxy remains unverified.

This document records implemented backend behavior. The common prefix is `/api`.

## Examinations, marks and computed results (B7 backend)

`/api/examinations` is private/no-store and accepts only active School Admin and Teacher sessions. The school ID comes only from the authenticated session; Super Admin has no routine academic-record access. Mutations require the exact configured `Origin` and matching CSRF token. Required unique indexes are checked before sensitive writes, and transactions protect configuration, mark, lifecycle and audit writes.

- `GET /examinations`: lists tenant-scoped records with `page`, `limit`, optional literal `search`, `sessionId`, `classId`, and lifecycle `status`. Teachers receive only effectively assigned dated subjects; a subject teacher receives only that subject while a class teacher can view the class configuration.
- `POST /examinations`: School Admin only. Accepts `{name,sessionId,classConfigs}`, where a config is `{classId,subjects:[{subjectId,maxMarks,examDate?}]}`. Classes, subjects and dates are tenant/session validated; subjects must belong to their class. Duplicate configuration/names and non-positive/non-finite maxima are rejected.
- `GET /examinations/:examId`: School Admin receives the full record. Teachers must send `classId` and `subjectId` and receive an assignment-authorized view only.
- `PATCH /examinations/:examId`: School Admin, Draft only, `{expectedVersion,name?,classConfigs?}`. Stale updates and configuration changes after marks exist are rejected. There is no deletion endpoint.
- `PATCH /examinations/:examId/status`: School Admin, `{status,expectedVersion,reason?}`. The normal progression is `DRAFT → OPEN → REVIEW → FINALIZED`; a reason permits `FINALIZED → REVIEW` for amendment. Opening requires an active session and dates for all configured subjects. Finalization requires submitted marks for every student enrolled on each historical subject exam date and locks normal writes.
- `POST /examinations/:examId/reopen`: School Admin, `{expectedVersion,reason}`. Reopens `REVIEW → OPEN`. To amend a finalized examination, use the status endpoint with `status: "REVIEW"` and a reason before correcting and re-finalizing.
- `GET /examinations/:examId/roster?sessionId&classId&subjectId`: returns the historical eligible roster and stored mark. Teacher access requires an effective class or matching subject assignment on the configured `examDate`.
- `PUT /examinations/:examId/marks`: School Admin or authorized subject/class Teacher. Accepts `{sessionId,classId,subjectId,marks:[{studentId,score,absent?,expectedVersion,submit?}]}`. It prevalidates the entire batch. `absent` defaults to false and requires a zero score when true. Zero is valid; missing has no mark record. A stale row, ineligible student, negative/non-finite/excessive score, wrong scope, or closed entry rejects the batch rather than reporting partial success. `submit:true` stores `SUBMITTED`; otherwise the mark is `DRAFT`.
- `POST /examinations/:examId/marks/:markId/corrections`: School Admin only. Accepts `{expectedVersion,score,submit,reason}` and permits reasoned corrections in `OPEN` or `REVIEW` only.
- `GET /examinations/:examId/results`: School Admin and class teachers receive computed complete class/student results plus a scoped completion summary. Subject teachers receive only their authorized subject rows, never other-subject totals. Optional `sessionId`, `classId`, `studentId` filters remain tenant-scoped.

Results are computed from marks and examination configuration rather than persisted redundantly. The deterministic points calculation is `sum(score) / sum(maxMarks) × 100`. The approved B10.1 policy applies two-decimal display, grade bands and subject-level pass requirements; unrounded values determine thresholds. Missing marks remain incomplete and an explicit absence is distinct from a non-absent zero. Audit events record configuration/lifecycle/finalization/reopen, mark entry/update, and reasoned corrections.

## School Admin academic setup (B5 backend)

All `/api/admin` routes require an authenticated active `SCHOOL_ADMIN` session. School scope is derived from that session; `schoolId` is never accepted as route, query or body authority. Responses are private and non-cacheable. Mutations also require the exact configured `Origin` and matching `X-CSRF-Token`.

- `GET /api/admin/overview`: returns the current active session (or `null`), student and teacher status counts, active class count, today's stored attendance summary and recent B5 administrative audit events. It deliberately has no examination, marks or analytics fields yet.
- Sessions: `GET /sessions`; `POST /sessions` (`{name,startDate,endDateExclusive}`); `PATCH /sessions/:id`; `PATCH /sessions/:id/status` (`ACTIVE` or `CLOSED`). Sessions begin `PLANNED`; only planned-to-active and active-to-closed transitions are allowed. Dates are real `YYYY-MM-DD` values with an exclusive end; the controlled index plan permits one active session per school.
- Subjects/classes: `GET`, `POST`, and `PATCH` under `/subjects` and `/classes`. Class creation accepts `{sessionId,grade,section?,subjectIds?}`; its same-school session and subjects are verified. Names/codes and class identity have the documented tenant-scoped uniqueness; reference records are archived/status-managed rather than deleted.
- Teachers: `GET /teachers`, `GET /teachers/:id`, `POST /teachers`, `PATCH /teachers/:id`, `POST /teachers/:id/reissue-activation`, and `PATCH /teachers/:id/status`. These reuse opaque seven-day activation tokens and never return raw tokens. Profile edits invalidate sessions; disabling increments authorization version and revokes sessions/tokens transactionally.

Teacher creation/reissue and School Admin provisioning/reissue include `activation: { delivered, mode, acceptedByProvider, deliveryStatus }`. `delivered` is retained for compatibility; with Gmail, it means the API accepted the message for processing. `acceptedByProvider` and `deliveryStatus: "accepted"` are explicit and do not confirm inbox delivery. A timeout can leave status `failed_or_unknown`; do not automatically retry an ambiguous send. Disabled/mock delivery reports `not_sent_or_unavailable`.
- Students: `GET /students`, `GET /students/:id`, `POST /students`, `PATCH /students/:id`, `POST /students/:id/enrollments`, and `POST /enrollments/:id/transfer`. Admission identifiers are school-unique. Active-session/class enrollment rejects duplicate/overlapping intervals; transfer ends the former enrollment and creates a successor transactionally.
- Assignments: `GET /assignments`, `POST /assignments`, and `PATCH /assignments/:id/end`. `CLASS` assignments have a null subject; `SUBJECT` assignments require an active same-school teacher and a subject configured for the class. Effective-date class/subject authorization helpers are provided for future Teacher Workspace routes.

All references are verified in the tenant-scoped repository. Strict validation rejects unknown write fields and query operators. Relevant mutations append audit events. Actual replica-set index, rollback and concurrent-write verification remains pending authorized infrastructure.

## Teacher workspace and attendance (B6 backend)

`/api/teacher` requires an active Teacher session and is private/no-store. Its server-derived school and teacher identity scope every lookup. `GET /overview`, `GET /classes`, `GET /classes/:classId/students`, `GET /students`, and `GET /students/:studentId?sessionId=...&classId=...` expose only date-effective assignments and date-valid enrollments. A subject assignment permits the assigned class/student roster and profile read; it does not confer attendance recording, attendance history/summaries, marks, report-card, or unrelated academic-record access. Subject-only student-detail responses contain only `student` and `enrollment`; attendance fields are omitted before any attendance query. A class teacher receives attendance history only from dates covered by the effective class-teacher assignment windows and through the requested access date; the summary uses submitted/locked registers in those windows for the current enrollment. Multiple active class-assignment windows are unioned without widening the tenant, class, student, or enrollment scope. Student detail deliberately contains no examinations, marks, results, report cards, or AI data.

`/api/attendance` requires an active School Admin or Teacher session and is private/no-store. `GET /roster?sessionId&classId&date` loads a date-valid eligible roster and any register. `POST /registers` and `PATCH /registers/:id` use the same required query scope plus `{expectedVersion,records:[{studentId,status}],submit}`. Writes require exact Origin and CSRF protection. A School Admin can manage own-school attendance; a Teacher must have an effective `CLASS` assignment (a `SUBJECT` assignment alone is denied). `PRESENT` and `ABSENT` are the only status values. A partial `DRAFT` is valid; `submit:true` requires every eligible student to be marked. Submitted/locked registers reject normal writes. `POST /registers/:id/corrections`, restricted to School Admin, accepts `{expectedVersion,reason,records}` and records bounded old/new status audit evidence. `GET /registers` and `GET /summary` accept paginated/scoped session, class, student and date-range filters; Teacher requests require a class/session/date scope and one class-teacher assignment effective for the complete requested range.

The attendance percentage is `present / marked × 100`, rounded to two decimals. It is `null` for a zero denominator. Unmarked entries and dates without registers are not absences; register summaries return missing separately. Dates must be valid `YYYY-MM-DD`, on or after the active session start, before its exclusive end, and no later than the server's current UTC school-date placeholder. Calendar/timezone/holiday, additional-status, permanent-lock and correction policy remain open; the present limits are conservative reversible defaults, not a claim of an approved school calendar.

## Platform overview, schools and onboarding (B4 backend)

All endpoints below require an authenticated, active Super Admin session. Mutations also require the exact configured Origin and `X-CSRF-Token`. Responses are private and non-cacheable.

- `GET /api/platform/overview`: counts schools by status and total, School Admin accounts by status and demo requests by status; includes the five most recent schools and up to ten recent administrative audit events.
- `GET /api/platform/schools`: accepts `page` (1–10000), `limit` (1–100), `search`, `status` (ACTIVE or SUSPENDED), and `sort` (`name` or `recent`); returns `{items,total,page,limit}`. Search is literal case-insensitive text.
- `GET /api/platform/schools/:id`: returns `{school}` or 404.
- `POST /api/platform/schools`: accepts `schoolCode`, `name`, and optional `contactEmail`, `contactName`, `timezone`; creates an ACTIVE school. Duplicate school code returns 409.
- `PATCH /api/platform/schools/:id`: accepts only `name`, `contactEmail`, `contactName`, `timezone`.
- `PATCH /api/platform/schools/:id/status`: accepts `{status}` as ACTIVE or SUSPENDED; repeating the current status or referencing a nonexistent school returns 409. Suspension invalidates school user authentication versions and revokes sessions transactionally; reactivation does not restore them.

### School Admin accounts

- `GET /api/platform/schools/:id/admins`: paginated School Admin directory for the target school. It accepts `page` (1–10000), `limit` (1–100), optional literal case-insensitive `search`, and `status` (`INVITED`, `ACTIVE` or `DISABLED`), returning `{items,total,page,limit}`. Password hashes and authentication-version fields are never returned.
- `POST /api/platform/schools/:id/admins`: accepts only `{name,email}` and atomically creates an `INVITED` School Admin for an ACTIVE school, a single-use activation token, and `ACCOUNT_CREATED` / `ACTIVATION_ISSUED` audit events. The account email is globally unique; collision returns `409 DUPLICATE_ACCOUNT`. The raw opaque activation token is passed only to the server-side delivery adapter and is never returned or logged. Response is `201 {admin,activation:{delivered,mode}}`; `delivered:false` honestly means no email has been sent.
- `POST /api/platform/schools/:schoolId/admins/:adminId/reissue-activation`: revokes unused earlier activation tokens and issues one new seven-day token only for the matching `INVITED` School Admin. It appends `ACTIVATION_REISSUED`; it returns `409 INVALID_TRANSITION` for a missing, cross-school, active or disabled target. Its response does not contain a raw token.
- `PATCH /api/platform/schools/:schoolId/admins/:adminId/status`: accepts only `{status}`. `INVITED` or `ACTIVE` can move to `DISABLED`; disable increments `authVersion`, revokes all active sessions and unused one-time tokens in the same transaction, and appends `ACCOUNT_STATUS_CHANGED`. A disabled account with a password can return to `ACTIVE`; a disabled unactivated account can return to `INVITED` and must then receive a reissued activation link. Invalid, repeated or cross-school transitions return `409 INVALID_TRANSITION`.

### Demo inbox

- `GET /api/platform/demo-requests`: paginated list accepting `page` (1–10000), `limit` (1–100), optional literal case-insensitive `search`, and `status` (`NEW`, `CONTACTED` or `CLOSED`), returning `{items,total,page,limit}`.
- `GET /api/platform/demo-requests/:id`: returns `{demoRequest}` or `404 NOT_FOUND`.
- `PATCH /api/platform/demo-requests/:id/status`: accepts `{status}` from `NEW`, `CONTACTED` and `CLOSED`. A changed non-`NEW` status records `handledBy` and `handledAt`; return to `NEW` clears them. Repeated/missing requests return `409 INVALID_TRANSITION`. Every status update is transactional with an append-only `DEMO_REQUEST_STATUS_CHANGED` audit event.

### Demo request to school onboarding

This is a controlled, manual sequence: a Super Admin reviews the inquiry, contacts the requester outside the product, registers the school with `POST /schools`, provisions the School Admin with `POST /schools/:id/admins`, then marks the inquiry `CONTACTED` or `CLOSED` as appropriate. It never automatically creates a school, account, calendar booking or sends a public response beyond the existing request confirmation. The School Admin sets a password through `POST /api/auth/activate` using the opaque link delivered by an approved server-side adapter. The default delivery adapter is disabled, so an invite can be recorded but cannot be received until the owner approves and configures a provider.

School creation requires the unique `schools.schoolCode` index and account provisioning/status changes require the unique `users.emailKey`, unique `authTokens.tokenDigest`, and `authSessions.userId/revokedAt/expiresAt` indexes. Security-sensitive account writes fail closed with `503 SERVICE_UNAVAILABLE` when those indexes are unavailable. Changes and corresponding audit events use database transactions. Real MongoDB integration, concurrency and index verification remain pending.

## Report cards and deterministic academic analytics (B8 backend)

`/api/report-cards` and `/api/analytics` are private/no-store. They accept only active School Admin and Teacher sessions; Super Admin has no route to individual academic records, analytics or PDFs. Tenant scope always comes from the session. Mutating draft/PDF routes additionally require the exact configured Origin and matching CSRF header.

- `GET /report-cards`: paginated issued-snapshot list with `page`, `limit`, optional `sessionId`, `examId`, `classId`, `studentId` and status. School Admin receives own-school records. Teachers are reauthorized as class teachers against the report class and dated examination subjects before each result is returned.
- `POST /report-cards/drafts`: accepts `{examId,classId,studentId}` and derives a non-persisted current-data draft with student/enrollment/session/class/examination identity, subject marks, deterministic totals, attendance summary and no invented grade/pass result. An authorized class teacher can generate it; a subject-only teacher cannot receive complete results.
- `POST /report-cards/drafts/class`: accepts `{examId,classId}` and produces authorized class-teacher draft items from historical enrollment context. It is a bounded response workflow, not an official batch issuance.
- `POST /report-cards/drafts/pdf`: accepts the individual draft payload and streams a PDFKit PDF. It is visibly labelled `DRAFT — NOT AN OFFICIAL REPORT`, has a safe inline filename and `Cache-Control: private, no-store`; no file is stored on disk.
- `GET /report-cards/:id` and `GET /report-cards/:id/pdf`: retrieve an issued immutable snapshot and stream its official PDF after rechecking tenant/class-teacher authorization. Official PDFs use the stored snapshot, not mutable records, and sensitive downloads append a minimal audit event.
- `POST /report-cards/drafts/issue`: School-Admin-only official issuance for a finalized, complete, policy-calculated draft. It creates an immutable version-one snapshot or returns `409 REPORT_CARD_ALREADY_ISSUED`.

`reportCards` declares unique tenant/exam/student/version and partial-current-issued indexes, plus a historical student/session list index. Issued snapshot content is immutable. B10.1 uses these indexes for approved issue/supersession transactions.

- `GET /analytics/class?sessionId&classId[&subjectId&fromDate&toDate]` returns assignment-scoped subject percentage averages from submitted marks and examination comparison points. Class teachers and School Admins also receive attendance totals/trends; subject-only teachers receive no `attendance` property or attendance-derived metrics. Teacher attendance dates are intersected with the effective class-teacher assignment windows. Each examination point marks whether it is provisional (`status !== FINALIZED`). Missing marks are excluded rather than converted to zero; a zero denominator returns `null`.
- `GET /analytics/students/:studentId?sessionId&classId[&subjectId&fromDate&toDate]` returns a permitted student's examination progression, with `performanceChange` only when at least two complete examination points exist. Class teachers and School Admins also receive attendance data; subject-only teachers receive no `attendance` property. No risk threshold or classification is applied.
- `GET /analytics/dashboard` accepts the class query and returns the same chart-ready scoped class structure. `GET /admin/overview` may append `academicAnalytics` when supplied the same complete class query; `GET /teacher/overview` may append it when supplied `sessionId` and `classId`. Empty/no-data and zero are distinct.

Analytics derives from authoritative attendance, examination and mark records. It has no external AI provider, no saved AI insight collection, no fabricated thresholds and no external student-data transfer.

## AI insights and remarks (B9 backend)

`/api/insights` requires an active School Admin or Teacher session and sets `Cache-Control: private, no-store`. Tenant identity is always derived from the authenticated account. Super Admins are denied. All writes additionally require the exact configured Origin and valid CSRF token; `POST /generate` has a tighter in-process per-minute limit.

- `GET /insights` lists bounded, tenant-scoped insight records with optional session, class, student, subject, kind and review-status filters. `GET /insights/:id` rechecks the same scope. School Admin sees own-school records; class teachers see their assigned class; subject teachers only see assigned-subject records without attendance indicators. Attendance-only and attendance-bearing records are denied even when a record also has a subject scope.
- `POST /insights/generate` accepts `{sessionId,classId,studentId,subjectId?,fromDate?,toDate?}`. It derives attendance and performance only from the existing scoped analytics/attendance records. The approved versioned policy is active by default and may be replaced only with schema-validated server configuration. It returns `INSUFFICIENT_EVIDENCE` or `NO_SUPPORTED_OBSERVATIONS` without fabricating evidence. Missing attendance rows and incomplete marks remain unavailable, never become absence or zero. Duplicate current evidence returns the existing deterministic-fingerprint record.
- `POST /insights/manual-remarks` accepts the same scope plus bounded `text`, creating a human-authored draft. `PATCH /insights/:id/review` accepts `{action:"APPROVE"|"DISCARD",text?}`. Approval is an explicit human operation. A changed deterministic evidence fingerprint makes an AI/rule draft `STALE` and returns `409 INSIGHT_STALE`; it cannot be approved. Approved manual or AI remarks may appear in a report-card draft and can only enter an official snapshot at approved issuance; snapshots remain immutable.

Only allowlisted, de-identified numeric indicators enter the provider adapter. Names, admission IDs, school/student IDs, raw records, credentials and prompt text do not. `AI_PROVIDER=disabled` stores deterministic rule observations without fabricated provider text; explicitly labelled `mock` is local/test-only and makes no network call; `gemini` is an optional server-side structured-output adapter. Provider failures, timeouts or invalid output surface a safe `502`/`503` response and do not affect attendance, marks, reports or manual remarks.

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

## B10.1 approved academic policy, reports and AI

The active MVP policy is `mvp-demo-2026-v1`. It applies approved two-decimal mark/display precision, point-weighted overall percentage, a 33% pass requirement in every applicable subject, and A+/A/B+/B/C/D/F bands. Results expose subject-level and distinct overall grade/pass status; unrounded values determine thresholds. A submitted `absent:true` mark must score zero and remains distinguishable from a non-absent zero. Missing marks remain incomplete.

`POST /api/report-cards/drafts/issue` is School-Admin-only and returns `201 {reportCard}` only for complete finalized results. A current card blocks duplicate issue with `409 REPORT_CARD_ALREADY_ISSUED`. Snapshots include policy provenance and are immutable. After a reasoned, re-finalized result amendment, `POST /api/report-cards/:id/supersede` accepts `{examId,classId,studentId,reason}` and returns `201 {reportCard}` only where the prior card is current and the result revision advanced; otherwise `409 REPORT_CARD_NOT_CURRENT` or `REPORT_CARD_NOT_AMENDABLE`. The prior snapshot is retained as `SUPERSEDED`.

`AI_INSIGHT_POLICY_JSON` defaults to the approved versioned thresholds: attendance below 75%, decline of at least 10 points across two complete comparable results, and three consecutive recorded eligible absences. Insufficient marked-day/comparison evidence returns `INSUFFICIENT_EVIDENCE`. `AI_PROVIDER` supports `disabled`, local `mock`, and `gemini`; safe provider failure codes are `AI_INVALID_OUTPUT` (502) and `AI_INVALID_CREDENTIALS`, `AI_INVALID_MODEL`, `AI_QUOTA_EXHAUSTED`, `AI_TIMEOUT`, or `AI_UNAVAILABLE` (503).

The Gemini adapter calls the Interactions REST endpoint with the documented `Api-Revision: 2026-05-20` header and requests a structured JSON `{text}` response. The owner confirmed free-tier eligibility and terms; synthetic provider attempts timed out, so actual structured output and account model access remain unverified. No API route sends direct client input or any identifier to the provider.

## POST /api/demo-requests

Public JSON submission. Required header `Idempotency-Key` is a randomly generated UUID v4; reuse it for retries of the same submission, and use a new key for a new request. A reused key returns `409 DUPLICATE_SUBMISSION` without revealing inquiry contents. Following an uncertain first response, 409 indicates that the key was already stored; it does not verify that a changed payload matched the original. Keep the original key and payload together. This guarantee requires the documented unique database index; the endpoint returns 503 rather than write when that index is missing.

Required trimmed strings: `fullName` (1–120 characters), `workEmail` (valid email, at most 254 characters), `institutionName` (1–160), and `requesterRole` (1–120). Optional trimmed strings: `schoolSizeRange` (at most 80) and `priorities` (at most 1000); empty optional strings are omitted. Unknown fields are rejected. Role and school-size option sets are not yet approved, so these are bounded strings. Use synthetic data for development and tests.

After persistence, returns `201` with `{"message":"Request received"}` and `Cache-Control: no-store`; no email delivery is implied. Returns `400 INVALID_REQUEST` for invalid input or key, `503 SERVICE_UNAVAILABLE` for persistence/index failure, and `429 RATE_LIMITED` after five requests per 15 minutes per in-memory limiter key. No public read/list endpoint exists. Real database behavior, indexes, and deployment proxy rate-limiting remain unverified.
