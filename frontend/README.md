# Classwise frontend

## D1 hosted beta preparation (2026-12-06)

Netlify configuration is in the root `netlify.toml`: frontend base `frontend`, build `npm run build`, publish `dist`, Node `24.23.0`, public API base `/api`, API proxy before the SPA fallback. Replace its documented example Render hostname with the actual service hostname before release. Netlify must have no backend secrets, and `VITE_ENABLE_MOCK_API` must remain unset/false in production.

The centralized API client uses same-origin credentials, reads the root-path CSRF cookie and handles refresh/logout. This design still needs hosted testing of forwarded Origin, multiple Set-Cookie headers, cookie scope, CSRF, refresh, logout and private response caching; local build/config tests do not verify Netlify edge behavior. See [`docs/DEPLOYMENT.md`](../docs/DEPLOYMENT.md) §12.

The Classwise frontend is a React 19/Vite 8 single-page application for the three staff roles: Super Admin, School Admin and Teacher. Student and parent logins are intentionally absent.

## F1 foundation

- React Router route shells for public, authentication, Super Admin, School Admin and Teacher workspaces.
- Shared Figma-derived tokens and CSS Modules for public marketing, auth and application components.
- Implemented approved reference surfaces: landing, demo request/confirmation, login and School Admin overview foundation.
- Reusable controls: buttons, icon buttons, fields/selects, alerts, badges, modal, data table, pagination, loading/skeleton, empty/error states and tooltip.
- Fetch client using `/api`, HttpOnly-cookie credentials, double-submit CSRF headers, normalized failures, abort-signal support and single-flight refresh coordination.
- An explicit development-only mock transport. It is off by default, cannot be enabled for a production build, and never replaces a failed real request.

## F5 examinations and academic outcomes

School Admin and Teacher routes now provide examination setup and lifecycle actions, marks/results, draft report previews and history, academic analytics, and reviewed insight/remark workflows. UI access follows role-specific actions; the backend remains authoritative for tenant and assignment checks. Synthetic mode includes in-memory records for these workflows and always reports AI explanations as disabled. It does not call an LLM or persist changes.

The Chromium F5 smoke verifies individual and class drafts, switching students, disabling issuance for incomplete results, issuing a finalized complete result as School Admin, refreshed history, and both PDF downloads. The test checks downloaded PDF signatures. Synthetic downloads are labeled sample files. The B8 backend suite separately exercises the PDF renderer with synthetic records. Live database transactions, hosted delivery and enabled AI remain unverified.

F6.1 review on 2026-12-06 split public/auth/role workspaces by route and moved Recharts into a chart-only chunk. The largest minified chunk is now 443.76 kB (124.99 kB gzip), down from 1,026.79 kB (296.55 kB gzip). The main entry is 402.16 kB (124.17 kB gzip). Backend authorization and frontend/API contracts were reviewed; no verified backend integration defect was found in this offline pass. No live services were contacted. The production mock-mode guard has a regression test. See `docs/IMPLEMENTATION_PLAN.md` §9.12 for verification results and the F6.2 owner-assisted checklist.

## Local setup

1. Copy `.env.example` to `.env` only if the destination does not exist and you need to change public local settings. Never overwrite existing environment files.
2. Run `npm install`.
3. Run `npm run dev`.

The development proxy forwards `/api` to `http://localhost:5000`; start the backend independently when testing real integration. Keep `VITE_ENABLE_MOCK_API=false` for real backend work. For an isolated synthetic visual/auth walkthrough only, set it to `true` in a local development `.env`; use `admin@classwise.invalid` and `DemoPassword!1`.

## Verification and browser smoke tests

Run `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, and `npm audit --audit-level=high` for the offline frontend checks. The audit requires access to the npm registry; record it as unavailable if the registry cannot be reached.

Run `npm run test:e2e` and `npm run test:e2e:mock` for all browser smoke tests. On Windows, if Playwright hangs while shutting down a child server after the assertions pass, start the matching server separately and set `PLAYWRIGHT_EXTERNAL_SERVER=true` (production preview on port 4173) or `F2_EXTERNAL_SERVER=true` (synthetic Vite server on port 4174) for the test command. Stop the separately started server after the test process exits.

## F4 Teacher workspace

The Teacher workspace provides assigned class and subject views, an authorized searchable/filterable student directory and profile, class teacher attendance drafts/submission/history/summaries, assigned subject marks drafts/submission for open examinations, and the shared account settings/password and sign-out flows. It uses `/api/teacher`, `/api/attendance` and `/api/examinations` via the centralized API client. Server role, tenant and assignment checks remain authoritative. Subject-only student-detail responses now omit attendance fields on the backend; class-teacher history and summaries are limited to active assignment dates. Analytics follows the same attendance-visibility boundary.

Mock mode has synthetic Teacher data and supports the same page flows in memory. It is only enabled through `VITE_ENABLE_MOCK_API=true` during development and never takes over after a real API error. Marks keep missing entries blank, preserve zero as a score, represent examination absence separately, and validate the configured maximum and two-decimal precision before writing. Attendance submission requires every eligible student to be marked. Submitted attendance is read-only for teachers.

F4 verification commands: `npm test`, `npm run lint`, `npm run format:check`, `npm run build`, and `npm run test:e2e:mock` (synthetic-only browser flow).

### Verify live local CSRF handling

Start the existing backend and frontend dev servers with `EMAIL_PROVIDER` and database settings left in their private environment files. Sign in through `http://localhost:5173`, then inspect browser Application → Cookies for the current host: `cw_csrf` should have `Path=/`, `SameSite=Strict`, and should not be HttpOnly; `cw_access` remains HttpOnly at `/api`, and `cw_refresh` remains HttpOnly at `/api/auth`. Check cookie attributes only; do not copy or print cookie values.

Reload the app and confirm `/api/auth/me` restores the session. After the 15-minute access cookie expires, reload again and confirm `/api/auth/refresh` succeeds and `/api/auth/me` retries successfully. For an authenticated write, use an owner-approved isolated local/test database and synthetic records, then confirm the Network panel shows a matching `X-CSRF-Token` request header and no `CSRF_FAILED`; do not use a real school record for this check. The automated backend tests continue to verify that missing or mismatched headers are rejected.

## Commands

| Command                    | Purpose                                                          |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run dev`              | Start Vite at `http://localhost:5173`                            |
| `npm run build`            | Make a production build                                          |
| `npm run lint`             | Run ESLint                                                       |
| `npm test`                 | Run Vitest and React Testing Library tests                       |
| `npm run test:e2e`         | Run Playwright browser checks (install browsers first if needed) |
| `npm run format:check`     | Verify project formatting                                        |
| `npm run audit:production` | Audit production dependencies                                    |

## Figma fidelity notes

F1 uses the approved file's verified palette: `#3155A6`, `#E5EDF9`, `#182320`, `#53605B`, `#FAF9F6`, `#E2E5E0`, `#E6EFE6` and `#F7ECD9`; Inter and Plus Jakarta Sans; 4–96px spacing; and 6–16px radii. Mobile adaptations follow the supplied login frame and the responsive rules in `FRONTEND_DESIGN_SPEC.md`. The unfinished mobile landing reference was treated as an adaptation, not a new visual language.

The approved School Admin dashboard has been connected only to `GET /api/admin/overview`. Examination data and AI insights stay visibly unavailable until their dedicated frontend phases; F2 does not implement the School Admin academic module.

## Deployment boundary

Netlify must proxy same-origin `/api` to the Render backend before cookie/CSRF hosting behavior can be considered verified. No deployment configuration or provider change is included in F1.

## F3 School Admin academic portal (2026-12-05)

F3 implements the School Admin academic setup, teacher/student administration and attendance workflows. All mutations use the centralized cookie/CSRF client; tenant identity is never supplied as frontend authorization. Real requests go to the implemented `/api/admin` and `/api/attendance` endpoints. Verification remains synthetic: no database fixture, live mutation, provider request, additional initial Super Admin, environment-file edit or backend modification was performed.

| Route                              | Workflows                                                                                                                                                                              |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin/dashboard`                 | Actual school aggregates, active session, stored attendance counts, administrative activity and functional setup/registration links                                                    |
| `/admin/sessions`                  | Search/status/pagination, create/edit planned sessions, confirmed activation/closure; one active session enforced by the backend                                                       |
| `/admin/subjects`                  | Search/status/pagination, create/edit name/code, archive/reactivate                                                                                                                    |
| `/admin/classes` and `/:entityId`  | Session/status/search/pagination, class/section creation/editing, subject multiselect, archive/reactivate, roster and assignment views                                                 |
| `/admin/teachers` and `/:entityId` | Search/status/pagination, account provisioning, profile editing, confirmed disable/restore, activation reissue, teaching assignments                                                   |
| `/admin/students` and `/:entityId` | Search/admission/session/class/status filters, pagination, registration, profile editing, status management, enrollment, transfer and predecessor history                              |
| `/admin/assignments`               | Session/class/teacher/status filters, pagination, class/subject responsibility creation and effective-date end form                                                                    |
| `/admin/attendance`                | Daily scope selection, date-valid roster, Present/Absent/unmarked distinctions, draft save, confirmed submission, reasoned corrections, history and date-range/student/class summaries |

Academic forms use readable reference selectors rather than requiring users to enter database identifiers. Reference lists traverse server pagination. Server failures remain errors; there is no automatic mock fallback. Pending mutations prevent duplicate submission and modal dismissal; empty, loading, error/retry and success states reuse established controls. Mobile tables scroll within their container. Closed mobile navigation is hidden from keyboard access; the open drawer traps focus and supports Escape and an internal close control.

Session edits are limited to PLANNED. Normal lifecycle is PLANNED → ACTIVE → CLOSED; closing retains history and blocks new active-session enrollment/assignment/attendance work. Class creation can use planned or active sessions. Enrollment and assignments require active sessions/classes, active students or teachers respectively, same-school references and valid effective dates. Backend overlap, uniqueness and concurrency checks remain authoritative. Transfers retain the ended enrollment and create a successor; no enrollment deletion or automatic promotion is added. Teacher profile edits revoke sessions. Disabled teacher restoration offers activated/unactivated choices because the API does not expose password eligibility; the server determines whether ACTIVE or INVITED is valid. Reissue is only offered for INVITED teachers, and unsent activation is reported explicitly.

Attendance uses the backend's current UTC date boundary. Dates must be within the active session and not future dates. Partial drafts preserve unmarked students; submission requires the eligible roster to be complete. Writes carry `expectedVersion`; stale/locked writes fail visibly and can be reloaded. Stored marks cannot be cleared to unmarked because the API has no deletion contract. Submitted/LOCKED registers use the separate correction endpoint with changed rows and a mandatory reason; correction preserves the register lifecycle. Each write is limited to 500 rows by the API. The frontend sends changed rows, and prevents oversized requests. History summaries count only submitted/locked registers, excluding drafts and unrecorded dates from absences. The status filter applies to history; it does not alter summary totals, matching the backend repository.

The backend currently exposes register metadata and aggregate summaries for closed-session history, but its roster endpoint requires an active session/class. Consequently, closed-session row-level attendance is not fabricated or made editable. Active-session history rows can reopen their register. The student list API does not join class/roll information: class/session filtering is server-backed, while enrollment class, roll number, dates and transfer reasons are shown on student details. No export, attendance notes, bulk student deletion, parent contact or student login is invented. Examination results, report cards, advanced analytics and AI remain explicitly labeled F5 destinations; Teacher-facing work remains F4.

Figma frames `33:253`, `34:526` and `35:669` were inspected read-only. The implementation reuses the approved sidebar/topbar, ivory canvas, white cards, blue accents, typography, badges, tables and button sizes. Student/enrollment detail and attendance layouts extend those references with supported workflows. Unsupported specimen result/AI panels, sample exam dates and static attendance trends were removed from the live dashboard. Responsive adaptations use the same system; no Figma edits were made.

Synthetic fixtures are tab-local and explicitly labeled. The School Admin mock starts with an active synthetic session, two sections, one subject, an active teacher, twelve students and enrollments. It supports mutable directories, account/status transitions, enrollment history, assignment permissions and versioned attendance. These are UI contract simulations, not proof of MongoDB transactions, indexes or live authorization. Mock mode still resets on full reload and cannot be enabled in production.

F3 verification: frontend lint, production build and formatting passed; 30 Vitest/React Testing Library tests passed (including nine new F3 tests); five Chromium smoke tests passed, including the two consolidated F3 workflows and the existing three F2 workflows. Browser tests abort actual `/api` requests. Desktop assignment and mobile attendance screenshots were inspected. The existing mock Playwright configuration now includes `f2.spec.js` and `f3.spec.js`; use the previously documented external mock-server option on Windows when automatic server cleanup hangs. No dependency changed, so no dependency audit was repeated. Live authentication, email delivery, database indexes/transactions and hosted proxy behavior remain owner-authorized verification gates; full F6 regression/accessibility checks remain pending.

## F2 public, authentication and Super Admin module

Public routes: `/`, `/request-demo`, and successful-submission-only `/request-demo/confirmation`. Public navigation targets implemented sections, staff login and the inquiry form. FAQs expand with scope-based answers; unsupported family messaging, Late attendance and pricing claims were removed. Demo submissions use one idempotency key per mounted form, including retries. Form option values retain the F1 reversible defaults; public legal text, contact address and final marketing copy remain owner decisions.

Authentication routes: `/login`, `/activate`, `/forgot-password`, `/reset-password`, and `/<role-prefix>/settings`. Settings display the authenticated profile and change password; no profile-update API exists. Activation/reset accept `#token=...` (preferred) or `?token=...`, remove the token from the address bar, apply the backend's 12–64 code-point/72-byte limit, and require explicit sign-in afterward. Do not share real links in screenshots or logs. Referrer suppression protects account links from external font requests. Recovery responses deliberately do not confirm account existence or email delivery. Change-password signs the user out; unsuccessful logout remains visible and retryable.

The client restores `/auth/me` using the existing single-flight cookie refresh, sends CSRF on refresh and protected mutations, and clears the authenticated UI after a definitive session failure. Wrong current passwords and service failures do not masquerade as expired sessions. Browser storage holds no authentication tokens. The backend remains the authorization boundary.

Super Admin routes:

| Route                                   | Implemented behavior                                                                           |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `/super-admin/dashboard`                | School/account/inquiry counts, recent schools, platform audit activity and quick actions       |
| `/super-admin/schools`                  | Server-backed search, status filter, sort and pagination                                       |
| `/super-admin/schools/new`              | Registration with validated institution/contact fields                                         |
| `/super-admin/schools/:schoolId`        | Details, editing, confirmed suspension/reactivation                                            |
| `/super-admin/schools/:schoolId/admins` | Directory/search/filter/pagination, provisioning, disable/restore and activation reissue       |
| `/super-admin/demo-requests`            | Searchable, filtered, paginated inquiry inbox                                                  |
| `/super-admin/demo-requests/:requestId` | Inquiry/contact details, confirmed NEW/CONTACTED/CLOSED transitions and manual onboarding link |
| `/super-admin/settings`                 | Profile display, password change and shared sign-out                                           |

All use the centralized real `/api/platform` and `/api/auth` contracts. There are no Super Admin academic-record, billing, tenant-deletion, public signup or student/parent routes. Empty, loading and retryable error states use shared components. Modals trap focus, restore it on close, support Escape, and prevent dismissal while mutations are pending.

Backend limitations are reflected in the UI: an existing contact email cannot be cleared through the current schema; leave it blank to retain it. Disabled account responses do not expose activation/password eligibility, so restoration offers clearly labeled activated/unactivated actions and lets the server validate the selected transition. Only an invited account can reissue activation. An invite with no provider acceptance is reported as unsent; Gmail acceptance is described as accepted for processing, not confirmed inbox delivery. Raw activation tokens are never shown.

### Synthetic verification

Mock mode is development-only, explicitly labeled on every page and never used as a fallback for a failed real API. Start a separate local mock server without editing any environment file:

```powershell
$env:VITE_ENABLE_MOCK_API='true'
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4174 --bypass-lock
```

The bypass flag permits this separate verification server alongside an existing owner Vite process. It does not stop or reconfigure that process. Mock users are `platform@classwise.invalid`, `admin@classwise.invalid`, and `teacher@classwise.invalid`, each initially using the synthetic-only password `DemoPassword!1`. Mock activation accepts 43 `a` characters; reset accepts 43 `r` characters. These synthetic links are single-use within the current tab/module lifetime and change the synthetic School Admin password. All mock records, changes and sessions are in memory and reset on full reload; no email or database write occurs.

`npm run test:e2e:mock` normally starts its own mock Vite server. Windows automatic server shutdown hung in this environment. Against the separately started mock server, use the supported external-server option in a separate terminal:

```powershell
$env:F2_EXTERNAL_SERVER='true'
npm run test:e2e:mock
```

The browser smoke suite aborts all actual `/api` requests, so an accidentally non-mock server fails the checks without touching the backend. Stop only your test server afterward. The production `npm run test:e2e` suite stays separate and uses the built preview.

F2 validation on 2026-12-05: 21 Vitest tests passed; three synthetic Chromium smoke workflows passed (desktop public-to-platform lifecycle, mobile navigation/filtering, activation/reset/recovery). Production build, lint and formatting checks passed. A production build with mock mode explicitly enabled was rejected as expected. No dependency was added or changed, so dependency security checks were not repeated. Live cookies/proxy, database transactions/indexes, actual delivery and secure live integration remain unverified. The owner's reported backend readiness and existing initial Super Admin are respected; no account creation CLI, backend mutation, deployment or Git command was run.
