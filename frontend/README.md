# Classwise frontend

The Classwise frontend is a React 19/Vite 8 single-page application for the three staff roles: Super Admin, School Admin and Teacher. Student and parent logins are intentionally absent.

## F1 foundation

- React Router route shells for public, authentication, Super Admin, School Admin and Teacher workspaces.
- Shared Figma-derived tokens and CSS Modules for public marketing, auth and application components.
- Implemented approved reference surfaces: landing, demo request/confirmation, login and School Admin overview foundation.
- Reusable controls: buttons, icon buttons, fields/selects, alerts, badges, modal, data table, pagination, loading/skeleton, empty/error states and tooltip.
- Fetch client using `/api`, HttpOnly-cookie credentials, double-submit CSRF headers, normalized failures, abort-signal support and single-flight refresh coordination.
- An explicit development-only mock transport. It is off by default, cannot be enabled for a production build, and never replaces a failed real request.

## Local setup

1. Copy `.env.example` to `.env` only if the destination does not exist and you need to change public local settings. Never overwrite existing environment files.
2. Run `npm install`.
3. Run `npm run dev`.

The development proxy forwards `/api` to `http://localhost:5000`; start the backend independently when testing real integration. Keep `VITE_ENABLE_MOCK_API=false` for real backend work. For an isolated synthetic visual/auth walkthrough only, set it to `true` in a local development `.env`; use `admin@classwise.invalid` and `DemoPassword!1`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite at `http://localhost:5173` |
| `npm run build` | Make a production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest and React Testing Library tests |
| `npm run test:e2e` | Run Playwright browser checks (install browsers first if needed) |
| `npm run format:check` | Verify project formatting |
| `npm run audit:production` | Audit production dependencies |

## Figma fidelity notes

F1 uses the approved file's verified palette: `#3155A6`, `#E5EDF9`, `#182320`, `#53605B`, `#FAF9F6`, `#E2E5E0`, `#E6EFE6` and `#F7ECD9`; Inter and Plus Jakarta Sans; 4–96px spacing; and 6–16px radii. Mobile adaptations follow the supplied login frame and the responsive rules in `FRONTEND_DESIGN_SPEC.md`. The unfinished mobile landing reference was treated as an adaptation, not a new visual language.

The approved School Admin dashboard has been connected only to `GET /api/admin/overview`. Examination data and AI insights stay visibly unavailable until their dedicated frontend phases; F2 does not implement the School Admin academic module.

## Deployment boundary

Netlify must proxy same-origin `/api` to the Render backend before cookie/CSRF hosting behavior can be considered verified. No deployment configuration or provider change is included in F1.

## F2 public, authentication and Super Admin module

Public routes: `/`, `/request-demo`, and successful-submission-only `/request-demo/confirmation`. Public navigation targets implemented sections, staff login and the inquiry form. FAQs expand with scope-based answers; unsupported family messaging, Late attendance and pricing claims were removed. Demo submissions use one idempotency key per mounted form, including retries. Form option values retain the F1 reversible defaults; public legal text, contact address and final marketing copy remain owner decisions.

Authentication routes: `/login`, `/activate`, `/forgot-password`, `/reset-password`, and `/<role-prefix>/settings`. Settings display the authenticated profile and change password; no profile-update API exists. Activation/reset accept `#token=...` (preferred) or `?token=...`, remove the token from the address bar, apply the backend's 12–64 code-point/72-byte limit, and require explicit sign-in afterward. Do not share real links in screenshots or logs. Referrer suppression protects account links from external font requests. Recovery responses deliberately do not confirm account existence or email delivery. Change-password signs the user out; unsuccessful logout remains visible and retryable.

The client restores `/auth/me` using the existing single-flight cookie refresh, sends CSRF on refresh and protected mutations, and clears the authenticated UI after a definitive session failure. Wrong current passwords and service failures do not masquerade as expired sessions. Browser storage holds no authentication tokens. The backend remains the authorization boundary.

Super Admin routes:

| Route | Implemented behavior |
| --- | --- |
| `/super-admin/dashboard` | School/account/inquiry counts, recent schools, platform audit activity and quick actions |
| `/super-admin/schools` | Server-backed search, status filter, sort and pagination |
| `/super-admin/schools/new` | Registration with validated institution/contact fields |
| `/super-admin/schools/:schoolId` | Details, editing, confirmed suspension/reactivation |
| `/super-admin/schools/:schoolId/admins` | Directory/search/filter/pagination, provisioning, disable/restore and activation reissue |
| `/super-admin/demo-requests` | Searchable, filtered, paginated inquiry inbox |
| `/super-admin/demo-requests/:requestId` | Inquiry/contact details, confirmed NEW/CONTACTED/CLOSED transitions and manual onboarding link |
| `/super-admin/settings` | Profile display, password change and shared sign-out |

All use the centralized real `/api/platform` and `/api/auth` contracts. There are no Super Admin academic-record, billing, tenant-deletion, public signup or student/parent routes. Empty, loading and retryable error states use shared components. Modals trap focus, restore it on close, support Escape, and prevent dismissal while mutations are pending.

Backend limitations are reflected in the UI: an existing contact email cannot be cleared through the current schema; leave it blank to retain it. Disabled account responses do not expose activation/password eligibility, so restoration offers clearly labeled activated/unactivated actions and lets the server validate the selected transition. Only an invited account can reissue activation. An invite recorded with `activation.delivered=false` is explicitly reported as unsent; raw activation tokens are never shown.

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
