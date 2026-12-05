# Classwise — Implementation Plan

**Repository:** `ClassWise/`  
**Audience:** Codex and other coding agents, project owner  
**Status:** Planning complete; application implementation not yet verified.  
**Strategy:** Backend foundation first, then vertical slices (database → secure API → tests → frontend → integration). Public pages can be delivered early without compromising backend dependencies.

## 1. Starting point and authority

The project owner has confirmed that the `ClassWise` folder already exists and `git init` has already been performed. Do not initialize Git again. The presence of source files, installed dependencies, cloud resources and actual documentation in the local repository is not independently verified. Inspect the workspace using ordinary file-reading tools only; do not run Git to inspect it.

Read root `AGENTS.md` first. The following project documents are located in `ClassWise/docs/` (paths relative to repository root):

| Document                       | Responsibility                                                       |
| ------------------------------ | -------------------------------------------------------------------- |
| `docs/PROJECT_OVERVIEW.md`     | Product goals and scope                                              |
| `docs/TECH_STACK.md`           | MERN stack, proposed libraries and technical conventions             |
| `docs/FEATURES.md`             | Current functional requirements, permissions and acceptance criteria |
| `docs/DATABASE_DESIGN.md`      | MongoDB data model, indexes, relationships and integrity             |
| `docs/FRONTEND_DESIGN_SPEC.md` | Actual Figma design handoff and implementation constraints           |
| `docs/DEPLOYMENT.md`           | Netlify, Render, Atlas and deployment/security requirements          |
| `docs/IMPLEMENTATION_PLAN.md`  | This roadmap, task status and completion gates                       |

Latest owner decisions override outdated statements: three active login roles (Super Admin, School Admin, Teacher), no student account or self-service portal in the MVP. Basic staff-managed student records remain mandatory. School Admin creates academic structure, student enrollments and teacher assignments by the current proposed permission model. Teachers manage authorized academic data, not unrestricted student registration or class creation. Class-teacher and subject-teacher permissions are assignments, not extra login roles. Do not silently finalize unresolved policies.

**Design rule:** Use the existing [Classwise Figma file](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ) and `FRONTEND_DESIGN_SPEC.md`. Reproduce approved frames faithfully. For required screens with no approved frame, derive layouts from the existing public/auth/dashboard shells, typography, colors, spacing, tables, forms, cards and navigation. Do not wait for a design for every page, redesign the theme, or use screenshots as the interactive UI. The landing mobile frame is unfinished; adapt it, while preserving the verified mobile login. Do not implement extra features merely because a mockup shows them.

**Budget:** Target ₹0 additional service costs within free-tier limits. React/Vite/JavaScript, Node/Express, MongoDB Atlas M0/Mongoose, JWT/bcrypt and PDFKit are the core stack. Netlify frontend and Render backend. External AI is optional; provider, email delivery and authentication lifecycle remain open until approved. No paid services or live deployment without permission.

## 2. Mandatory owner-controlled Git workflow

**Codex must not execute any Git command without the project owner's explicit permission.** This applies even to read-only commands (`git status`, `git diff`, `git log`, `git branch`, `git check-ignore`, `git ls-files`, etc.), initialization, Git aliases, commands hidden inside scripts, extensions, automation and other tools that invoke Git. Do not bypass the restriction using GitHub APIs, `gh`, MCP tools, GUI actions or direct manipulation of `.git/` internals. Inspect ordinary source files and use non-Git tools for workspace review. Check package scripts before running them; do not invoke scripts that perform unauthorized Git operations.

**The owner personally performs all commits, staging, pushes, branch creation/switching, PR creation/merging and other repository/history/remote operations.** Codex may suggest commands in text or prepare a proposed commit message, but must not execute these actions. Permission for a specific read-only check does not authorize another command or any write action. Git setup is already done; never reinitialize it.

Codex may create/edit normal source files, `.gitignore`, local `.env.example` references, documentation, manifests and tests as authorized by the current phase. Current owner policy ignores all `.env` and `.env.*` files, including `.env.example`; do not commit any environment file. Creating `.gitignore` does not require executing Git. Verify ignore patterns by reading them; ask the owner to run Git checks and share sanitized results when actual tracked/ignored status must be confirmed. Do not claim that secrets are untracked merely because ignore patterns exist. Owner-run checks may include `git check-ignore frontend/.env frontend/.env.example backend/.env backend/.env.example` and `git ls-files --cached -- frontend/.env frontend/.env.example backend/.env backend/.env.example` (filenames only; never disclose values). For previously tracked files, owner runs `git rm --cached -- <path>`. If a secret is tracked or leaked, advise owner-led rotation and remediation. Never alter history yourself.

At each phase handoff, report files changed, actual non-Git checks, outstanding owner-run Git verification and a suggested commit message if useful. The owner decides when to commit/push. No phase completion depends on Codex making a commit.

## 3. Execution protocol and progress

- Work only on the phase/task requested by the owner; do not automatically proceed to the next phase. Inspect existing files before changes and preserve user work.
- At the start of a phase, identify prerequisites, relevant docs, concrete tasks, affected models/pages/API operations, risks and unresolved decisions. Use the actual repository's package scripts; proposed paths below are not evidence of existing code.
- Implement each vertical slice in small testable steps. Prioritize server-side authentication, tenant scoping and assignment permissions before exposing protected UI. Use synthetic fixtures for tests and demos.
- Use `[ ]` for pending tasks and `[x]` only for owner-confirmed or actually verified work. If blocked, append `BLOCKED: reason / required action` to the unchecked item. Do not mark incomplete implementation or untested workflows done. A phase can be partial even if its UI exists.
- Document test commands actually run, results, skipped checks, configuration prerequisites and remaining problems. Do not claim successful integration from mock data alone. Keep a short log in §9 and update phase status after verified work.
- Obtain owner approval for policy decisions that affect academic results, security, data retention, provider costs or scope. Continue independent tasks when possible; never hard-code arbitrary grades or eligibility rules.
- Stop at each phase gate and provide a handoff. Owner approval is needed to move to another phase, create cloud resources, run any Git command, use real credentials or deploy. Do not ask the owner to paste secrets in chat; they configure them privately.

## 4. Roadmap and dependencies

| Phase | Module                                  | Depends on                          | Status                                                                       |
| ----- | --------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------- |
| 1     | Project setup and backend foundation    | Existing folder                     | Partial — folder/Git init confirmed only                                     |
| 2     | Public website and demo requests        | 1                                   | Not started                                                                  |
| 3     | Authentication and security             | 1                                   | Backend B3 implemented and isolated tests verified; frontend/live DB pending |
| 4     | Super Admin                             | 2 demo inbox, 3                     | Not started                                                                  |
| 5     | School Admin academic setup             | 4                                   | Backend implemented; frontend and live verification pending                  |
| 6     | Teacher workspace                       | 5                                   | Backend implemented; frontend and live verification pending                  |
| 7     | Attendance                              | 5, 6                                | Backend implemented; frontend and live verification pending                  |
| 8     | Examinations, marks and results         | 5, 6                                | Backend B7 implemented and isolated tests verified; frontend/live DB pending |
| 9     | Report cards                            | 8, 7 for attendance summary         | Not started                                                                  |
| 10    | Analytics and AI                        | 7, 8, 9 for reviewed report remarks | Not started                                                                  |
| 11    | Responsive UI and accessibility polish  | 2–10                                | Not started                                                                  |
| 12    | Final testing and authorized deployment | 1–11                                | F6.1 complete; D1 deployment preparation complete; hosted verification/deployment pending owner action |

Implement progressively: earlier dashboards can show genuine empty/unavailable states for modules not yet integrated. Phase 11 is final polishing, not permission to postpone accessibility or responsive behavior in earlier phases. Phase 12 is final testing, not the first time tests are written.

## 5. Detailed phases

### Phase 1 — Project setup and backend foundation

**Goal:** A secure, runnable local foundation, without reinitializing Git. Read AGENTS, stack, database, deployment and design specifications. Do not run Git commands.

- [x] Existing `ClassWise/` directory created by owner (owner-confirmed).
- [x] Git repository initialized by owner (owner-confirmed; no agent verification using Git).
- [x] Inspect ordinary workspace files; verify root `AGENTS.md` and all seven docs under `docs/`. Preserve existing code/configuration and report missing files.
- [x] Create/update root `.gitignore` **before** dependency installation or real env files. Ignore all `.env` and `.env.*`, including `.env.example`, dependencies, build/coverage, logs, keys, database dumps and generated report outputs. Preserve legitimate assets and lockfiles. Owner Git verification remains pending.
- [ ] Establish `frontend/` and `backend/` (or reconcile existing layout); choose consistent npm package setup, compatible Node runtime and lockfiles based on TECH_STACK. No unnecessary dependencies. Review scripts for indirect Git actions.
- [ ] Set up React + Vite, React Router, shared CSS variables, typography, baseline layouts and API client; install only libraries required for current tasks.
- [x] Set up Express modular structure, configuration, validation, safe error handling, security headers, logging redaction, bounded request sizes and baseline rate limiting; no credentials in output. Proxy-specific rate limiting remains unverified.
- [ ] Create sanitized `frontend/.env.example` and `backend/.env.example`. If creating local `.env` placeholders, do not overwrite existing files. Owner privately supplies `MONGODB_URI`, signing keys and other required secrets. Validate required config at startup; conditional AI configuration must not block core functionality.
- [ ] Prepare Mongoose connection and controlled pooling. Owner provisions/authorizes Atlas M0, app-scoped user, network restrictions and isolated development/test databases; use TLS and verify database identity. No broad network allowlist or live seed without approval.
- [ ] Establish `/api/health` (proposed documented readiness contract; no sensitive diagnostics), local API prefix and Vite proxy; test connection/failure behavior. Use `APP_ORIGIN` and `VITE_API_BASE_URL` per DEPLOYMENT; avoid conflicting aliases.
- [ ] Configure linting/formatting and test harness (Vitest/Supertest and applicable frontend testing tools); isolated replica-set-compatible test DB for transactions. Add README local startup and owner-only setup steps, not actual secrets.
- [ ] Verify frontend and backend startup, production frontend build, health endpoint, safe invalid-config failure and real isolated DB connection. Review ignore rules; ask owner for authorized manual Git verification of private files and examples.

**Gate:** Local frontend reaches real backend; backend connects to intended isolated database; health and error tests pass; secrets remain private. If Atlas credentials or owner-run Git checks are missing, keep those tasks pending and report blockers. No accounts or school data needed yet.

### Phase 2 — Public website and request demo (F01)

**Dependencies:** Phase 1; public route contract and approved marketing content.

Backend-only update: public submission implementation and isolated automated tests are in place. Real MongoDB persistence, unique-index creation and concurrency are pending an authorized isolated database. Frontend, approved dropdown values and retention policy remain pending. The public endpoint uses a required UUID v4 idempotency key and refuses writes until the documented unique index exists.

- [ ] Implement public layout, landing desktop and responsive mobile adaptation from Figma `9:2`; preserve public visual hierarchy, CTA patterns and approved content. Resolve unsupported claims, trust strip, FAQ, pricing and contact destinations; no fabricated endorsements or dead links presented as working.
- [ ] Implement Request Demo `15:2` and Confirmation `15:56`; required fields: full name, work email, institution, role; optional school size and priorities. Dropdown options and retention policy need approval.
- [ ] Add `demoRequests` model, bounded validation, abuse/rate limiting and public submit operation (proposed `POST /api/demo-requests`). Store valid requests only, avoid student data; prevent accidental duplicate submission and retain form values on error.
- [ ] Connect form to API, show success only after persistence, add loading/error states and confirmation navigation. No email success claims unless configured and tested.
- [ ] Link Login to its planned route when implemented; during this phase do not fake authentication. Add not-found fallback and approved anchors; defer undefined legal/pricing/help content until owner approves.
- [ ] Test desktop/mobile, keyboard use, required/invalid fields, malformed payload, throttling, success persistence and failure recovery. Verify public endpoint does not reveal requests.

**Gate:** A fictional school can submit a valid request and see real confirmation. No public school registration/signup; internal inquiry handling follows Phase 4.

### Phase 3 — Authentication and security (F02, F15)

B3 backend implementation: school/user/token/audit foundations now include sessions; login, logout, current user, refresh rotation/reuse detection, CSRF/origin checks, activation, recovery/reset, password change, reusable role/tenant helpers and an owner-gated Super Admin CLI are implemented with isolated tests. The approved lifecycle is 15-minute JWT access cookies, seven-day opaque refresh sessions, strict same-origin request checks and mock-only email. Live index/transaction, hosted-proxy, Node 24 and frontend work remain pending.

**Dependencies:** Phase 1; confirm JWT lifetime, cookie/session strategy, revocation, activation/recovery mechanism and optional email before affected implementation.

- [x] Build `schools`, `users`, applicable `auditEvents` foundation and conditional `authTokens` only as needed; unique normalized account identifiers, allowed role enum, bcrypt hashing, valid school association. No student credentials. Live indexes remain pending.
- [x] Define server auth middleware, role guards, verified tenant identity, disabled-account/suspended-school checks, input validation and safe denial by default. Prevent client role/school spoofing; establish CSRF/origin protections for selected cookie flow. Assignment authorization remains for its later module.
- [x] Implement login, logout, current-session/current-user operations (proposed `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`); rotate/revoke/expire sessions according to approved lifecycle. Generic login failures, rate limit, no plaintext credentials. Live transaction/index validation remains pending.
- [x] Provide controlled initial Super Admin provisioning using environment-guarded owner-approved workflow; no fixed production passwords. Do not execute against a real database without approval.
- [ ] Implement common `/login` using actual desktop `26:32` and mobile `26:93` designs, password visibility toggle, accessible form, loading/error states, role-specific redirect and protected route shell.
- [ ] Implement derived activation/set-password, forgot/reset password pages and matching backend actions when workflow approved; backend is complete, but frontend and real delivery remain pending.
- [x] Test login/logout/expired or invalid session, unauthorized roles, school suspension/account deactivation including old sessions, token misuse, brute-force controls, cookie/CSRF/origin behavior and cross-tenant rejection. Use controlled fixtures; no student role route. Real MongoDB transaction/index and hosted cookie/proxy checks remain pending.

**Gate:** All three roles can authenticate through approved setup and reach their allowed workspace shell; unauthorized access denied server-side. Pending recovery/activation decisions explicitly block those tasks, not unrelated implementation.

### Phase 4 — Super Admin (F03 and demo request handling)

B4 backend implementation is complete with isolated HTTP/model tests: Super Admin overview/school management, School Admin provisioning/listing/status/revocation/activation reissue, and demo inbox list/detail/status APIs are implemented. Every protected mutation enforces same-origin CSRF checks; onboarding and account/demo state changes append audit events in their transactions. Raw activation tokens are sent only to the server-side delivery adapter and never returned. Real isolated MongoDB replica-set index, transaction, rollback and concurrency verification plus all Super Admin frontend work remain pending; the Phase 4 UI gate is not complete.

**Dependencies:** Phase 3; Phase 2 for inquiry list. Confirm institution identifiers, onboarding fields, activation delivery and account status rules.

- [x] Implement platform overview aggregates and school list/search/filter/detail operations, scoped to Super Admin (proposed `/api/platform/schools`, `/api/platform/overview`). Avoid individual student data and revenue/billing metrics.
- [x] Implement register school, update permitted institution fields and provision School Admin account linked to school. Unique email/token/session indexes are required before provisioning; school/user/token/audit writes share one transaction. Raw activation tokens never cross the API boundary. Live replica-set rollback/race checks remain pending.
- [x] Implement school activation/suspension with confirmation, audit and immediate access denial even for existing sessions. Preserve all academic history; no destructive tenant deletion. School Admin disable revokes sessions/tokens and increments authorization version; status restoration does not restore sessions.
- [x] Implement minimal demo inquiry list/details/status workflow from stored requests (new/contacted/closed); no automatic email/calendar booking or self-service signup. Status changes set/clear handling metadata and append an audit event.
- [ ] Build derived Super Admin dashboard, schools list, registration form, school details, administrator management and inquiry pages using existing app shell. Account/settings controls limited to approved functionality.
- [x] Add isolated B4 HTTP/model tests for authorization, Origin/CSRF protection, strict validation, duplicate accounts, activation-token non-disclosure/reissue denial, account transitions, demo filters/details/status failures and public inquiry denial. Full backend regression and lint pass. Live database index, rollback, concurrent provisioning and two-school persistence tests remain pending an owner-authorized isolated replica-set database.

**Gate:** Super Admin can onboard a fictional school and grant its principal controlled login access; suspended school cannot access protected APIs. No billing or unrestricted academic browsing.

### Phase 5 — School Admin academic setup (F04–F07)

**Dependencies:** Phase 4; confirm session, enrollment, class/section naming, role and assignment policies.

- [x] 2026-12-04: Implemented backend `academicSessions`, `classes`, `subjects`, `teacherAssignments`, `students` and `enrollments`, including tenant-scoped queries, controlled index definitions, date/session/reference validation, archival/status lifecycle and historical enrollment transfer. Live index and transaction behavior remain pending approved infrastructure.
- [x] 2026-12-04: Implemented School Admin backend routes under `/api/admin` for dashboard, academic structure, teacher accounts/activation, assignments, student records and enrollment history. The contract is recorded in `API_CONTRACT.md`.
- [x] 2026-12-04: Implemented teacher invitation/reissue/disable, session invalidation, class/subject assignment responsibilities and reusable effective-date assignment authorization helpers. No teacher class/student-management permission was added.
- [ ] Build actual School Admin Overview (`30:163`), Students Management (`33:253`) and Student Details (`34:526`) frames. Derive class/section, session, subject, teacher, assignment and create/edit/detail forms from established patterns. Wire real data, search, filters, paging and actionable navigation; dashboard metrics from authorized data or truthful empty states.
- [ ] Test duplicate email/admission/class/enrollment rules, cross-school ID spoofing and references, concurrent uniqueness, enrollment history/transfer rollback, archived/inactive records, assignments and session switches. Staff-managed student records only; no student accounts.

**Gate:** Principal can set up school academic structure, register students and staff, assign a teacher to a class/subject and see school-scoped dashboard data. Two-school negative tests pass.

### Phase 6 — Teacher workspace (F08)

**Dependencies:** Phase 5; confirm class/subject access matrix and report authorization before exposing complete academic records.

- [x] 2026-12-04: Implemented backend teacher overview, assignment-derived class list, class roster, scoped student directory and student-detail reads under `/api/teacher`. Queries derive school/teacher identity from the authenticated session and enforce effective-date assignment scope on direct IDs, search and nested roster access. Attendance fields are backed by attendance records only; marks/results/reports are intentionally absent.
- [ ] Build derived Teacher Dashboard, My Classes, class details/roster, assigned-student directory and individual student details. Reuse admin shell/table/detail patterns with role-appropriate navigation.
- [ ] Show enrollment and available permitted academic summaries; later phases integrate real attendance, marks, reports and AI. Do not fabricate grades or enabled buttons for missing workflows. Link student details and class roster to the same eventual academic data sources.
- [ ] Test class teacher vs subject teacher, unassigned class, another school, revoked assignment and inactive account; check roster consistency and role redirects. No separate teacher-owned student copies.

**Gate:** An assigned teacher can sign in, select a class and open an authorized student profile without any student login. Unauthorized profiles rejected even via direct API calls.

### Phase 7 — Digital attendance (F09)

**Dependencies:** Phases 5–6; confirm school date/timezone, eligibility, statuses, submit/lock/correction policy and denominator. Present/Absent with unmarked distinct is the baseline; additional states need approval.

- [x] 2026-12-04: Implemented backend `attendanceRegisters` and `attendanceRecords`, controlled indexes, date-valid historical enrollment rosters, class-teacher attendance authorization, draft/bulk save, complete submit, School Admin correction, register history and deterministic summaries under `/api/attendance`.
- [x] 2026-12-04: Present/Absent are the only implemented statuses; missing records remain unmarked. Drafts permit partial entry; submission requires every eligible enrollment. Submitted/locked registers reject ordinary edits. As a reversible recommended default pending policy approval, only a School Admin may correct a submitted/locked record, with a bounded reason and old/new audit evidence. Future dates and non-active/out-of-bound session dates are rejected.
- [ ] Implement School Admin Attendance Management (`35:669`), derived teacher marking/history screens and student attendance detail. Integrate dashboard trends/KPIs using actual aggregates.
- [ ] Test duplicate register/record races, missing input, invalid dates, inactive/noneligible enrollment, correction permissions, submitted/locked states, concurrent changes and cross-school or unassigned teacher access.

**Gate:** Admin and authorized teacher can mark, save and review attendance, including corrections where approved; student details and dashboards reconcile with stored data.

### Phase 8 — Examinations, marks and results (F10–F11)

**Dependencies:** Phases 5–6; approve exam states, maximum marks, precision, grading/pass rules, weighting, missing/absence handling and locking before official results.

- [x] Implement backend `examinations` with scoped subjects/classes and valid configuration; implement `marks` with unique exam/student/subject identity, required references and bounded finite score. `/api/examinations` includes setup, roster, marks and results reads; indexes/transactions require live verification.
- [x] Implement backend School Admin exam creation/edit/state transitions; teacher subject-wise class grid and individual marks entry use the same stored mark and service. Optimistic versions, audit events and finalized-write protection are in place; `REVIEW → OPEN` correction requires an administrator reason.
- [x] Calculate deterministic backend totals, percentage and completeness; zero is valid and missing stays distinct. Grade/pass outputs deliberately remain `null`: thresholds, absence/exemption, weighting, decimal/display rounding and publication are unresolved and cannot be hard-coded. Finalization/reopen is audited.
- [ ] Derive exam list/details/create/edit, marks entry, results summary and student marks tabs. Role-scoped filters and clear max marks, validation, save states and incomplete/finalized indicators.
- [x] Add isolated route/model tests for invalid/non-finite marks, zero/missing distinction, tenant/role/CSRF boundaries, optimistic conflict mapping, incomplete finalization and index declarations. Real database duplicate/concurrent/race/rollback verification remains pending an authorized replica-set-compatible test database.

**Gate:** Authorized teacher can enter subject marks for an assigned student; admin can review and finalize according to approved rules. Official results reconcile; incomplete data cannot silently become official.

### Phase 9 — Automated report cards (F12)

**Dependencies:** Phase 8 results, Phase 7 attendance where included; confirm approval, versioning, corrections, signatures and distribution.

- [x] B8 backend: implement `reportCards` model with scoped immutable issued snapshots, version uniqueness and source academic identifiers. Non-persisted drafts are distinct from official reports; list/detail/PDF retrieval is connected. Official issue/correction/reissue remains policy-blocked, because publication, supersession and grading/passing rules are not approved.
- [x] B8 backend: use PDFKit from validated draft data or issued snapshots; stream authorized PDFs on demand with private/no-store headers and no permanent disk storage. Future approved issue/reissue must preserve earlier versions transactionally.
- [ ] Build admin report card list/detail/preview/approval and teacher authorized draft generation/download from assigned student detail. Proposed class teacher can preview complete reports; School Admin approves official issuance; subject-only teacher cannot bypass restrictions.
- [ ] Support manual teacher-reviewed remarks before AI; AI not a dependency for report generation. Include only approved data fields. No student download portal.
- [ ] Test totals/grades and attendance match source, PDF opens and contains expected content, unauthorized file requests denied, incomplete/stale records rejected, immutable snapshots and correction versioning. Check concurrent issue and failed render handling.

**Gate:** Authorized staff can generate real PDF report cards from stored data and issue official versions only according to approved workflow. No student account needed.

### Phase 10 — Academic analytics and AI (F13–F14)

**Dependencies:** Phases 7–8; Phase 9 for report remark integration. Approve thresholds, comparison periods, minimum evidence and free provider/privacy configuration before affected work.

- [x] B8 backend: implement school/assignment-scoped analytics endpoints with attendance trends/summaries, subject averages, examination comparisons and student performance changes from actual records. Results are chart-ready; provisional/finalized, incomplete/no-data and zero denominators are explicit. No frontend/Recharts work is included.
- [x] B9 backend: implement deterministic attendance rate/consecutive-recorded-absence and examination-change indicators from existing scoped records. Rules are server-injected and inactive without an approved policy; incomplete/missing data is not treated as poor performance.
- [x] B9 backend: implement `academicInsights` model/index plan, provenance/evidence fingerprints, draft/approve/discard/stale states, auditable review, duplicate prevention, and disabled/mock provider adapter. Provider payloads are de-identified allowlisted indicators; no external SDK or call is present.
- [x] B9 backend: implement protected `/api/insights` generation/list/detail/manual-remark/review operations with assignment boundaries, CSRF/origin checks, rate limits, safe provider failures and draft-only approved-remark linkage to report cards. B8 official issuance remains policy-blocked.
- [ ] Derive Admin Analytics & AI and Teacher Insights & Remarks screens; display evidence and human review status. Update real dashboard insights, not fabricated statistics.
- [x] B9 backend: isolated tests cover indicators/missing data, unconfigured thresholds, disabled/mock modes, output screening, provider payload minimization, route role/tenant/CSRF scope, review wiring and index declarations. Real MongoDB transactions, indexes, source-freshness writes and any external provider/quota behavior remain pending.

**Gate:** Analytics are accurate and scoped; optional AI can produce reviewable suggestions using approved data; core features work without AI. Human staff retain control.

### Phase 11 — UI consistency, responsiveness and accessibility

**Dependencies:** All implemented UI modules; no new product scope.

- [ ] Audit page/route inventory in §6 against implemented navigation, permissions and actual Figma frames. Compare approved desktop/mobile views and derived components; document adaptations rather than redesigning.
- [ ] Check landing mobile adaptation, demo form, auth, sidebar/drawer, dashboard grids, tables, forms, long text, charts and PDF preview at mobile/tablet/desktop sizes.
- [ ] Verify keyboard navigation, visible focus, semantic headings/labels, contrast, accessible errors, dialogs and charts with readable alternatives. Ensure controls have real functionality or are clearly unavailable; remove dead navigation rather than inventing features.
- [ ] Ensure loading, empty, validation, error, success, unauthorized, not-found and retry states; real data instead of placeholder metrics; handle API downtime and Render cold starts gracefully.
- [ ] Resolve approved public FAQ, contact/help, privacy/legal copy and navigation only as specified; do not fabricate policy/legal claims or unapproved prices. Settings/account controls limited to approved functionality.
- [ ] Run frontend component tests and relevant end-to-end checks; verify no student portal, public signup or unrelated ERP features.

**Gate:** Required flows are visually consistent, usable and responsive; conditional/unapproved pages are documented, not misleadingly presented as finished.

### Phase 12 — Final testing and authorized deployment

**Dependencies:** Earlier phase gates and approved release scope. Follow DEPLOYMENT.md; owner handles every Git/GitHub operation and authorizes cloud changes.

- [ ] Before release, run relevant local lint, targeted deployment-config tests and frontend production build. Per the owner's hosted-beta decision, comprehensive live authorization/data/integration testing and UI refinements follow initial deployment; use only synthetic data and the D1 smoke checks before beta use.
- [ ] Verify no secrets in generated frontend assets, examples, logs or artifacts; inspect ignore rules and ask owner to verify Git tracking/ignore status manually. Verify no dependency/version drift or paid services. Do not run Git commands to get commit SHA; owner supplies revision identifier if needed.
- [x] D1 prepared Render/Netlify settings, SPA/API proxy config, environment variable reference, Gmail API implementation plan, Atlas index/network procedure, deployment/rollback order, smoke checks and beta limitations. No hosting, database, email, Gemini or Git operation was performed.
- [ ] Review README, startup steps, environment variable names, local `.env.example` references, migration/index plan and deployment configs. Do not apply destructive migrations or seed live data. Validate approved backups/restore procedure and database identity.
- [ ] Owner creates/authorizes Atlas M0 and restricted database credentials/network configuration, Render free backend and Netlify free frontend. Owner configures real credentials privately and manually pushes approved source/creates PR as needed. No agent Git/GitHub actions.
- [ ] Prepare Render root/build/start/health configuration from actual scripts (`backend`, `npm ci`, `npm start`, `/api/health` proposed). Confirm runtime, port, secrets, Atlas connectivity and safe cold-start behavior. Render filesystem is ephemeral.
- [ ] Prepare Netlify build/publish (`frontend`, `npm run build`, `dist` proposed) and SPA fallback; test proposed same-origin `/api` proxy before catch-all redirect. Verify actual deployed origins, cookies/CSRF/CORS, response headers, PDF downloads, error handling and proxy timeouts. Do not expose secrets via `VITE_*`.
- [ ] Owner configures provider dashboards and deploys the beta after the dedicated Gmail API implementation is complete. Verify free-tier quota and stop before billable resources. Do not implement keep-alive traffic to evade host limits.
- [ ] Run deployed smoke test: public request → Super Admin onboard school → School Admin create class/teacher/student/assignment → teacher login → attendance → marks → authorized PDF → analytics/AI fallback. Use fictional data only; record actual outcomes.
- [ ] Document deployment URLs only after they exist, owner-provided revision, configuration without secrets, test results, known limitations, backup/rollback instructions and demonstration checklist.

**Gate:** Owner-managed hosted beta deployment and basic health/auth/email smoke checks; comprehensive live regression and UI refinement may follow deployment as explicitly directed. D1 preparation is complete, while deployment and live behavior remain pending.

## 6. Frontend page and route inventory

These routes are **proposed** conventions, not an existing router or a new product specification. Use nested routes/layouts and shared forms/dialogs where appropriate; a create/edit operation need not become a standalone page. Keep route contracts and navigation consistent, avoid duplicate views for the same action, and enforce backend access regardless of route visibility. Existing Figma references are listed in FEATURES and FRONTEND_DESIGN_SPEC. `Derived` means extend the existing design system, not create an unrelated design. An existing design does not override feature permissions.

| Page or view                         | Proposed route                                            | Access                              | Design                               | Phase                            |
| ------------------------------------ | --------------------------------------------------------- | ----------------------------------- | ------------------------------------ | -------------------------------- |
| Landing                              | `/`                                                       | Public                              | Figma `9:2`; mobile adaptation       | 2                                |
| Request Demo                         | `/request-demo`                                           | Public                              | Figma `15:2`                         | 2                                |
| Demo confirmation                    | `/request-demo/confirmation`                              | Public; no personal data            | Figma `15:56`                        | 2                                |
| Login                                | `/login`                                                  | Public                              | Figma `26:32`, `26:93`               | 3                                |
| Activate / set password              | `/activate`                                               | Valid invite; conditional           | Derived auth                         | 3                                |
| Forgot password                      | `/forgot-password`                                        | Public; conditional                 | Derived auth                         | 3                                |
| Reset password                       | `/reset-password`                                         | Valid reset token; conditional      | Derived auth                         | 3                                |
| Platform overview                    | `/super-admin/dashboard`                                  | Super Admin                         | Derived dashboard                    | 4                                |
| Schools                              | `/super-admin/schools`                                    | Super Admin                         | Derived directory                    | 4                                |
| Register school                      | `/super-admin/schools/new`                                | Super Admin                         | Derived form                         | 4                                |
| School details / edit                | `/super-admin/schools/:schoolId`                          | Super Admin                         | Derived detail                       | 4                                |
| School administrator management      | `/super-admin/schools/:schoolId/admins`                   | Super Admin                         | Derived directory/form               | 4                                |
| Demo inquiries / details             | `/super-admin/demo-requests`                              | Super Admin                         | Derived table/detail; proposed       | 4                                |
| Platform usage                       | `/super-admin/dashboard` (aggregate section)              | Super Admin                         | Derived dashboard                    | 4                                |
| School overview                      | `/admin/dashboard`                                        | School Admin                        | Figma `30:163`                       | 5; metrics integrated 7–10       |
| Academic sessions                    | `/admin/sessions`                                         | School Admin                        | Derived directory/form               | 5                                |
| Classes / sections                   | `/admin/classes`                                          | School Admin                        | Derived directory/form               | 5                                |
| Class details / roster               | `/admin/classes/:classId`                                 | School Admin                        | Derived detail                       | 5                                |
| Subjects                             | `/admin/subjects`                                         | School Admin                        | Derived directory/form               | 5                                |
| Teachers                             | `/admin/teachers`                                         | School Admin                        | Derived directory/form               | 5                                |
| Teacher details / assignments        | `/admin/teachers/:teacherId`                              | School Admin                        | Derived detail                       | 5                                |
| Teacher assignment management        | `/admin/assignments` or teacher/class detail tab          | School Admin                        | Derived form/table                   | 5                                |
| Students / registration              | `/admin/students`                                         | School Admin                        | Figma `33:253`; derived form         | 5                                |
| Student details / enrollment history | `/admin/students/:studentId`                              | School Admin                        | Figma `34:526`; derived editing      | 5; academic tabs integrated 7–10 |
| Teacher overview                     | `/teacher/dashboard`                                      | Teacher                             | Derived dashboard                    | 6                                |
| My Classes                           | `/teacher/classes`                                        | Teacher                             | Derived class list                   | 6                                |
| Class details / student roster       | `/teacher/classes/:classId`                               | Assigned Teacher                    | Derived table/detail                 | 6                                |
| Assigned students                    | `/teacher/students`                                       | Assigned Teacher                    | Derived directory                    | 6                                |
| Individual student details           | `/teacher/students/:studentId`                            | Assigned Teacher                    | Derived from Figma `34:526`          | 6; academic tabs integrated 7–10 |
| Admin attendance / register          | `/admin/attendance`                                       | School Admin                        | Figma `35:669`                       | 7                                |
| Teacher attendance / register        | `/teacher/attendance`                                     | Authorized Teacher                  | Derived from `35:669`                | 7                                |
| Attendance history                   | Within attendance and student detail views                | Scoped staff                        | Derived table/chart                  | 7                                |
| Examinations                         | `/admin/examinations`                                     | School Admin                        | Derived table                        | 8                                |
| Create / edit / exam details         | `/admin/examinations/new`, `/admin/examinations/:examId`  | School Admin                        | Derived form/detail                  | 8                                |
| Admin marks / results                | `/admin/examinations/:examId/results`                     | School Admin                        | Derived grid                         | 8                                |
| Teacher exams / details              | `/teacher/examinations`, `/teacher/examinations/:examId`  | Assigned Teacher                    | Derived table/detail                 | 8                                |
| Teacher marks entry                  | `/teacher/marks`                                          | Authorized subject/class assignment | Derived grid/form                    | 8                                |
| Student subject marks and results    | Student detail tabs in authorized workspace               | Scoped staff                        | Derived detail/table                 | 8                                |
| Admin report cards / approvals       | `/admin/report-cards`                                     | School Admin                        | Derived list/detail                  | 9                                |
| Teacher report cards / preview       | `/teacher/report-cards`                                   | Authorized class teacher            | Derived list/detail                  | 9                                |
| Report details / PDF preview         | Role workspace report detail, or dialog in student detail | Authorized staff                    | Derived detail                       | 9                                |
| Academic analytics and AI            | `/admin/analytics`                                        | School Admin                        | Derived dashboard/charts             | 10                               |
| Insights and remarks                 | `/teacher/insights`                                       | Assigned Teacher                    | Derived dashboard/detail             | 10                               |
| Account / profile / settings         | `/<role-prefix>/settings` or account menu                 | Authenticated role                  | Derived shell; approved actions only | 3–11                             |
| Forbidden / not found                | `/403`, route fallback                                    | Applicable users                    | Derived shell                        | 3, 11                            |
| Privacy / terms / contact / help     | Approved routes or external destinations only             | As approved                         | Derived public/app shell             | 11; conditional on content       |

No public Signup, Student Dashboard, Student Login, parent portal, fees, payroll, transport, timetable or billing routes. Login is common to the three active roles; the server determines permitted workspace. Account activation/recovery depends on approved onboarding. Pricing, public resources, global search and help affordances in Figma must not be interpreted as an obligation to invent pages or services. Record unresolved destinations and use approved alternatives; no fake success.

## 7. Cross-cutting definition of done

Apply these checks to every affected slice, not just the final phase:

- [ ] Relevant specification and approved policy followed; assumptions explicitly recorded.
- [ ] Data model and indexes match DATABASE_DESIGN; validation and uniqueness enforced server-side.
- [ ] Authentication, role, tenant and assignment authorization verified for each affected endpoint and nested reference, including reads, writes, search, aggregates and downloads.
- [ ] API contract and errors documented; relevant positive, negative, boundary and concurrency tests pass.
- [ ] Required frontend is integrated with real API data, follows the actual Figma references or derived design system, and handles loading/empty/error states responsively and accessibly.
- [ ] Relevant package scripts run successfully; actual results reported. Failed/unrun checks remain pending with reasons.
- [ ] Secrets excluded from examples, frontend bundle, logs and artifacts. No real student data, paid services or unapproved scope.
- [ ] Owner-run Git verification requested when needed; no agent Git or GitHub operations. No deployments without permission.
- [ ] Plan checkboxes and handoff log updated only for verified work; next phase not started automatically.

## 8. Decision register — do not assume final approval

| Decision                                                                           | Needed by                       | Current direction                                                                                     |
| ---------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Authentication expiry, cookie/proxy, refresh/revocation, activation and recovery   | 3                               | JWT/bcrypt; DEPLOYMENT proposed same-origin proxy; confirm lifecycle and delivery                     |
| Demo dropdown options, inquiry status, retention, marketing/legal text             | 2, 4, 11                        | Minimal inquiry flow; content approval pending                                                        |
| School identification, administrator limits, onboarding process                    | 4                               | Controlled provisioning; no public signup                                                             |
| Session/calendar/timezone, enrollment change, class/subject naming                 | 5                               | Preserve history; confirm precise rules                                                               |
| Class teacher/subject teacher visibility, attendance and report permissions        | 5–9                             | School Admin creates classes/students; assignment-based access, class teacher report preview proposed |
| Attendance statuses, eligible dates, locking, correction, denominator, thresholds  | 7, 10                           | Present/Absent and unmarked distinct; exact policy pending                                            |
| Exam types/states, weights, mark precision, missing/absent, grade bands/pass rules | 8                               | Deterministic calculation; policy pending                                                             |
| Official report approval, snapshots, corrections, signatures                       | 9                               | Admin issue and authorized teacher draft proposed                                                     |
| AI provider/model, evidence thresholds, minimum samples, budget/privacy            | 10                              | Optional free provider or disabled; human review; no real student data                                |
| Data retention/archival, backup, deletion and legal policies                       | Before affected modules/release | Non-destructive default; owner approval required                                                      |
| Actual deployment URLs, availability, free-tier limits and email                   | 12 (earlier if needed)          | Netlify/Render/Atlas M0 chosen; verify current conditions before provisioning                         |

Do not hold unrelated development when one decision remains open. Label blocked tasks and request a specific decision at the relevant phase. Record approved changes in the authoritative specification(s), not only in chat.

## 9. Progress and handoff log

| Phase | Confirmed or verified result                                                                                                                                                                                                                                                                             | Remaining work                                                                                                                                                                           |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Backend foundation reviewed; configuration validation and HTTP tests run without live credentials; see backend README.                                                                                                                                                                                   | Node 24, real isolated database connection, frontend/proxy, owner Git checks, and combined Phase 1 gate remain pending.                                                                  |
| 2     | Demo-request backend implemented and isolated tests run with a test-only injected repository.                                                                                                                                                                                                            | Real database/index/concurrency verification, public frontend and combined phase gate remain pending.                                                                                    |
| 3     | 2026-12-04: B3 backend auth/session/authorization implementation, isolated HTTP/security tests, docs and owner-gated provisioning script completed.                                                                                                                                                      | Frontend auth screens, live isolated replica-set indexes/transactions, Node 24, email provider decision/delivery, hosted proxy/cookie verification, and owner Git checks remain pending. |
| 4     | 2026-12-04: B4 backend implementation completed: protected platform school/admin/demo APIs, opaque activation issuance/reissue, account-session revocation, audit events, isolated B4 tests, full backend regression and lint.                                                                           | Super Admin frontend, owner-approved email delivery, real isolated replica-set transaction/index/concurrency/rollback tests, Node 24 and owner Git checks.                               |
| 5     | 2026-12-04: B5 backend academic setup implemented: School Admin dashboard aggregates, sessions/classes/subjects, teacher provisioning/status, students/enrollment history, teacher assignments, controlled indexes, audit events, isolated route/model/security tests, full backend regression and lint. | School Admin frontend, live isolated replica-set index/transaction/concurrency/rollback tests, email provider delivery, Node 24 and owner Git checks.                                    |
| 6–7   | B6 Teacher workspace and attendance backend implemented earlier with isolated tests.                                                                                                                                                                                                                     | Frontend, live database transaction/index/concurrency verification, Node 24 and owner Git checks.                                                                                        |
| 8     | 2026-12-04: B7 backend examination/mark foundation completed; B10.1 adds approved grades/pass, two-decimal marks, explicit examination absence and reasoned final-result amendment/re-finalization.                                                                                                      | Examination/results frontend and live isolated replica-set index/transaction/concurrency/rollback tests.                                                                                 |
| 9–10  | 2026-12-04: B8/B9 foundation plus B10.1 completed: authorized official issuance, immutable policy-bearing snapshots, supersession, approved observation thresholds, optional Gemini adapter, isolated tests, full regression and lint.                                                                   | Frontend, live isolated replica-set index/transaction/concurrency/rollback tests, private Gemini configuration/free-tier terms verification and owner-authorized provider smoke test.    |

After each authorized phase/task, append a brief entry with date, tasks completed, files changed, checks actually run and results, outstanding blockers/decisions, owner actions (including Git checks), and next proposed task. Do not fabricate a test log, commit SHA or deployment URL. The owner controls when to commit, push and start the next phase.

## 9.1 B10.1 handoff (2026-12-04)

- [x] Implement approved versioned academic policy: grade/pass calculation, unrounded decisions with two-decimal display, explicit examination absence, strict mark precision, and provenance in reports.
- [x] Replace policy-blocked official issuance with School-Admin approval, immutable snapshots, duplicate prevention, audited supersession, and snapshot-based PDFs.
- [x] Implement Gemini REST adapter using native `fetch`; disabled/mock modes, privacy allowlist, structured JSON validation, bounded timeout/output/tokens, route limits and safe retry/errors are retained.
- [x] Add B10.1 isolated tests; `npm run lint` and `npm test` passed (79 tests, 1 pre-existing todo). `npm audit --omit=dev --audit-level=high` reported 0 vulnerabilities.
- [ ] B10.2 owner-authorized live work: rotate the exposed credential; confirm the exact Classwise development database and current index/duplicate state; apply/index-check reviewed indexes; confirm account-specific Gemini free-tier/terms before any minimal synthetic provider request; then run non-destructive transaction/concurrency/PDF/AI checks with explicitly approved unique fixtures. No frontend or production deployment is part of B10.2.

## 9.2 B10.2 handoff (2026-12-04)

- [x] Verify Node.js 24.23.0 and npm 11.21.3 against the package engine (`>=24 <25`); `npm ci --dry-run --ignore-scripts` and the installed production dependency tree are consistent with the lockfile.
- [x] Validate the private environment without outputting values; all non-default required variables are present, Gemini is configured with `gemini-3.8-flash`, and `.env.example` documents all schema keys.
- [x] Review the offline plan: 46 indexes across 18 expected collections (22 unique, seven partial and two TTL), including tenant-scoped compound indexes. The guarded script is ready for owner-run application only after credential rotation and exact target confirmation.
- [x] Verify Google's current model and Interactions REST/structured-output documentation; add the required `Api-Revision: 2026-05-20` header and extend the isolated adapter contract test.
- [x] Run the full Node 24 regression suite (78 passed, one existing todo), lint, and `npm audit --omit=dev --audit-level=high` (zero production vulnerabilities).
- [x] Prepare the existing-development-database verification sequence and document the TTL retention consequence: applying the full plan can automatically delete expired authentication tokens and sessions, so that effect requires explicit owner review before application.
- [ ] Do not apply indexes or connect to the current database while the configured credential remains exposed. Do not create an account, persistent fixtures, external email service, or external Gemini request without the listed owner confirmations.

## 9.3 B10.2 continuation and B10.3 review

- Owner confirmed Gemini free-tier eligibility and applicable terms, and approved the two authentication TTL definitions. Synthetic Gemini attempts returned `AI_TIMEOUT` at 2.5 and 10 seconds; actual output and model access remain unverified. MongoDB credential exposure remains unresolved; no database connection or index application was performed.
- Reviewed endpoint inventory, authentication/tenant guards, key academic validation and TTL declarations. Corrected stale examination contract text and fixed floating-point rejection of valid two-decimal marks in request and model validation. This targeted offline review is not proof of complete API conformance or live security behavior.
- Node 24 regression: 79 passed, one existing todo; lint passed; production npm audit reported zero vulnerabilities. Initial account, email, persistent fixtures and live integration are owner-deferred. Frontend handoff appears in backend README; live integration and production readiness remain pending.

## 9.4 F1 frontend foundation (2026-12-05)

- [x] Create the standalone React 19/Vite 8 frontend package, sanitized public `.env.example`, Vite `/api` development proxy, ESLint/Prettier, Vitest/React Testing Library and Playwright configuration. The actual resolved versions are in `frontend/package.json` and `frontend/package-lock.json`.
- [x] Implement the Figma-derived global tokens and CSS Module foundations; reusable controls; public/auth/application layouts; responsive role navigation; route guards; forbidden/not-found screens; and opt-in development-only synthetic mocks. No Student/Parent portal or public signup was added.
- [x] Implement the approved landing, demo-request/confirmation, login and School Admin overview reference surfaces. The overview calls the implemented `/api/admin/overview` contract; unavailable examinations/AI data is explicitly shown as unavailable rather than fabricated. Other staff routes deliberately remain foundation placeholders until their approved vertical slices.
- [x] Implement a fetch client with same-origin `/api`, `credentials: include`, double-submit CSRF support, normalized errors, request cancellation, session-expiry routing support and single-flight refresh coordination. Browser storage is not used for tokens. Mock responses are contract-shaped, explicit and rejected by production builds.
- [x] Verify on Node 24.23.0/npm 11.21.3: frontend lint passed; Vitest passed (4 files, 6 tests); production build passed; Prettier check passed; local Vite returned HTTP 200; Playwright Chromium landing/mobile smoke tests passed; production `npm audit --omit=dev --audit-level=high` reported zero vulnerabilities; and the explicit production mock-mode guard rejected a build as expected.
- [ ] Real cookie/CSRF proxy behavior, database-backed sessions, account activation/recovery, backend-unavailable UI, visual comparison screenshots and all role/API integrations remain pending their relevant frontend phases and owner-authorized infrastructure.

## 9.5 F2 consolidated frontend handoff (2026-12-05)

- [x] Preserve the owner-approved F1 layouts and tokens; inspect the approved landing, demo form, confirmation and login Figma references read-only. Apply the owner's button-size override through shared components: navigation 42px, hero 50px, dashboard 38px, forms 46px, small actions 34px; reduce associated header/hero whitespace.
- [x] Complete public navigation/footer destinations, mobile navigation, expanding FAQs, backend-compatible marketing copy and validated demo submission/confirmation. Retain one submission key through retries; confirmation is gated by successful submission. No unsupported attendance states, family messaging, pricing or invented legal pages.
- [x] Implement activation/set-password, generic recovery acknowledgement, reset, change-password, logout failure handling, session restoration/expiry, role redirects, protected routes and account settings for the three staff roles. Fix refresh CSRF and preserve single-flight coordination. No authentication token storage in browser storage.
- [x] Implement the Super Admin overview; searchable/filterable/paginated school directory; register/details/edit; confirmed suspend/reactivate; school administrator directory/provisioning/status/reissue; demo inbox/details/status actions; profile display, password change and navigation. All real integration paths follow the implemented auth/platform contracts; no individual academic-record access is introduced.
- [x] Extend explicit development-only, visibly labeled synthetic mocks with mutable tab-local records, contract-shaped responses, duplicate/status/role errors and honest unsent-delivery notices. No backend edits, additional initial Super Admin, database connections/fixtures, deployment, dependency additions or Git/GitHub commands.
- [x] Validate with 21 Vitest/React Testing Library tests and three synthetic Chromium smoke workflows. Lint, formatting and production build passed; the production mock-mode build guard rejected an explicitly enabled mock build as expected. Desktop overview and mobile school details visually inspected. Windows automatic Playwright test-server shutdown hung; the supported external mock-server run completed successfully (three passed in 10.2 seconds). Actual `/api` requests are blocked in the synthetic browser suite. No dependency changes; security audit was not repeated.
- [ ] Owner-authorized secure live frontend authentication, database/index/transaction verification, email-provider/delivery validation and hosted cookie/CSRF/proxy verification remain pending. Owner reports health readiness and an existing initial Super Admin; credential exposure remains unresolved until the owner confirms remediation. No live verification is inferred from those reports.
- [ ] Final application regression/accessibility/integration testing and public legal/marketing-copy approval remain separate gates. Mock state resets on full reload. The current backend cannot clear contact email or expose disabled-account activation eligibility; UI limitations and server-validated restore choices are documented in `frontend/README.md`.

Files affected: frontend public/auth/platform pages; shared controls/layouts/navigation; auth context/API client and platform service; synthetic mocks; targeted unit/browser tests and mock Playwright configuration; frontend README; this plan and the design-spec owner override. Existing School Admin/Teacher academic modules were not advanced. Next logical implementation is the owner-authorized School Admin frontend phase; do not start it automatically.

Before committing, the owner should verify actual ignore/tracking/staging state locally. Ignore rules were inspected using file reads; no Git state is claimed. Suggested owner-run checks include `git check-ignore frontend/.env frontend/.env.example backend/.env backend/.env.example` (every path should be ignored) and `git ls-files --cached -- frontend/.env frontend/.env.example backend/.env backend/.env.example`. Owner runs `git rm --cached -- <path>` for each previously tracked env file, reviews staged files privately, and shares only sanitized results.

## 9.6 F3 School Admin frontend handoff (2026-12-05)

- [x] Implement the supported School Admin dashboard with actual school/session aggregates, attendance totals, administrative activity and functional quick actions. Remove static trends, specimen exams and unsupported live insight claims.
- [x] Implement academic session listing/search/status/pagination, planned-session creation/editing and confirmed activation/closure; subjects and class/section management, subject relationships and archival; teacher assignments with class/subject responsibilities and effective start/end dates.
- [x] Implement teacher listing/search/filter/pagination, provisioning, details/editing, confirmed account status transitions, activation reissue and assignment views. Unavailable email delivery is explicitly reported; raw tokens/passwords are never exposed.
- [x] Implement student directories/search/status/session/class filtering/pagination, registration/details/editing/status, enrollment, transfer and preserved enrollment/roll/date/reason history. Students remain academic records without login accounts.
- [x] Implement daily attendance scope/roster, draft/submit lifecycle, Present/Absent/unmarked counts, optimistic-version writes, locked-state handling, mandatory-reason corrections, date-range/class/student summaries and history review. Active-session history can reopen the register; closed-session row data is unavailable under the current backend roster contract and is not fabricated.
- [x] Reuse shared controls, validation, API client, auth guards and synthetic transport; extend the Figma system from read-only inspection of approved student/detail/attendance frames. Add complete reference selectors, responsive tables and keyboard-accessible mobile navigation. F4 and F5 workflows remain deferred and visibly identified.
- [x] Verify frontend lint, production build and formatting; 30 unit/component tests passed, including nine new F3 checks. Five Chromium smoke tests passed in 17.0 seconds: the existing three F2 checks plus consolidated F3 academic/student/teacher/assignment and attendance/mobile workflows. Inspect desktop assignment and mobile attendance screenshots. Synthetic browser tests block actual `/api` requests. No dependencies changed; audit was not repeated.
- [ ] Owner-authorized secure live cookies/CSRF, index/transaction/concurrency and database-backed workflows, actual activation/recovery delivery and hosted proxy remain unverified. F6 comprehensive regression/accessibility/integration remains pending. Mock sessions/data reset on full reload. Closed-session row-level attendance requires a backend read contract before it can be added; no backend change was made.

Files: new `frontend/src/pages/school/` workflow components/schemas/styles/tests, `services/schoolApi.js`, `mocks/schoolMock.js`, updated School Admin dashboard/router/navigation/shared mobile layout/mock dispatch, `e2e/f3.spec.js`, mock/default browser configurations, frontend README and this plan. No environment files, backend sources, dependencies, live records, Figma nodes, Git history/remotes or hosting settings were changed. The initially stopped F3 attempt retained no code; this continuation implements the authorized frontend scope.

The owner retains Git staging/commit duties and should privately verify ignored/tracked/staged files before committing, as described in the preceding handoff. No Git state is claimed. Next proposed task is F4 Teacher frontend, only after owner authorization; it has not started.

## 9.7 Transactional email workflows foundation (2026-12-05)

- [x] Add provider-independent activation/recovery delivery for `disabled` and `mock` modes and preserve School Admin/Teacher activation, invitation reissue, forgot-password and password-reset workflows.
- [x] Add branded HTML/plain-text templates, preserve token digests, expiry and single-use rules, generic recovery responses, and validated `APP_ORIGIN` links.
- [x] The initial local delivery provider was replaced by the owner-selected Gmail API integration in §9.13.

## 9.8 CSRF integration correction (2026-12-05)

- [x] Root cause confirmed: backend set the readable `cw_csrf` cookie with `Path=/api`, but the frontend is served at `/` and reads the cookie via `document.cookie`. Browser path scoping hid the cookie from the frontend, so its shared client omitted `X-CSRF-Token` while the cookie itself was sent on `/api` requests. The mock cookie already used `/` and the mock did not enforce CSRF, so synthetic workflows masked the mismatch.
- [x] Scope only `cw_csrf` to `/` on issue and clear; access and refresh cookie path restrictions, SameSite/Secure/HttpOnly flags, exact Origin check, session logic and server double-submit validation remain intact. Public demo inquiry remains unauthenticated and relies on its existing abuse/idempotency controls.
- [x] Add frontend/browser-path and shared-client header tests, session-restoration/refresh header coverage, backend cookie-path assertions, successful protected mutation, and missing/mismatched-CSRF rejection tests.
- [x] Backend lint passed; backend regression passed (85 passed, 1 existing todo). Frontend lint, regression (33 passed) and production build passed. Existing React `act(...)` warnings appeared in two pre-existing tests; they did not fail the suite.
- [ ] Owner-run local browser verification against the actual backend remains pending. Procedure is in `frontend/README.md`; use an approved isolated local/test database and synthetic records for a protected write. No private environment file was read, no live database mutation or email was made, and no F4 work has started.

Files: backend auth cookie serializer/tests, frontend centralized API client regression tests, frontend README local verification procedure and this handoff. Suggested owner commit: `fix(auth): expose CSRF cookie to frontend root`.

## 9.9 F4 Teacher portal (2026-12-05)

- [x] Implement teacher overview, assignments/classes/subjects, authorized student directory and details, daily attendance, marks entry, and shared account settings/session actions against the existing API client and backend routes.
- [x] Add development-only synthetic teacher data for teacher, attendance and examination mock contracts; keep mock mode explicit and do not fall back after real API failures.
- [x] Verify frontend lint and formatting; the full frontend unit suite passes (37 tests), production build passes with the existing large-chunk warning, and all six Chromium mock smoke tests pass (F2/F3 regression plus F4 Teacher workflows). The Teacher browser smoke was rerun after the final subject-label and attendance-history changes. No dependencies changed; dependency audit was not repeated.
- [x] Follow-up security fix: backend student detail now omits attendance fields and skips attendance queries for subject-only teachers; teacher analytics also omits attendance for subject-only access. Class-teacher history and metrics are clamped to active assignment date windows. Targeted regression coverage added; results recorded in §9.10.
- [ ] Full database-backed authorization, concurrency and deployed integration remain for F6; F5 examination administration/results/report cards/analytics/AI are not started by this phase.

Files: `frontend/src/pages/teacher/TeacherPages.jsx`, `teacher.module.css`, `TeacherPages.test.jsx`, `services/teacherApi.js`, `mocks/teacherMock.js`, route/navigation wiring, `e2e/f4.spec.js`, `playwright.mock.config.js`, frontend README and this plan. `F2.test.jsx` was updated for the now-implemented Teacher dashboard and `apiClient.test.js` received formatting-only changes to satisfy the repository check. No backend, environment, dependencies, live data, email, Figma file, deployment or Git operations were performed. Suggested owner commit: `feat(frontend): complete teacher portal workflows`.

## 9.10 F4 Teacher attendance authorization fix (2026-12-05)

- [x] Subject-only teachers retain assigned student profile access but receive no attendance history, summary, analytics attendance property, derived metric, or attendance-bearing stored insights. Restricted attendance queries occur only after class-teacher authorization.
- [x] Class-teacher student history and analytics attendance are bounded to active assignment date windows; tenant, class, student and enrollment filters remain enforced. Multiple assignment windows are safely unioned. School Admin analytics access remains unchanged.
- [x] Backend lint passes. Five focused suites pass (29 tests total): Teacher detail/assignment authorization, existing B6 attendance routes, B8 report-card/analytics, and B9 insights. No frontend source or dependencies changed, so frontend lint/build and dependency audit were not rerun; the frontend README was aligned with the corrected API.
- [ ] MongoDB-backed authorization/assignment integration and hosted behavior remain unverified; no live database or credentials were used.

Files: `backend/src/modules/teacher/teacher.repository.js`, `backend/src/modules/analytics/analytics.repository.js`, `backend/src/modules/insights/insights.repository.js`, shared effective assignment-window helper, focused authorization tests, `docs/API_CONTRACT.md`, backend/frontend READMEs and this plan. No frontend source files, dependencies, environment files, live data, email, Figma file, deployment, or Git state were changed. Suggested owner commit: `fix(backend): scope teacher attendance to class assignments`.

## 9.11 F5 School Admin and Teacher academic workflows (2026-12-05)

- [x] Implement frontend routes for examination configuration/lifecycle, marks and results, report-card previews/history, academic analytics, and reviewed insight/remark workflows for School Admin and assigned Teacher access.
- [x] Add API wrappers and explicit synthetic in-memory F5 workflows. Mock AI explanations stay disabled; no provider request or persistence is performed.
- [x] Verified F5 on 2026-12-06. The Chromium test previously selected the history status while the preview form was loading. Tests now select controls inside the intended form and verify individual and class drafts, student switching, official issuance, refreshed history and both PDF downloads.
- [x] Frontend lint, formatting, 44 unit tests, production build, seven synthetic Chromium tests and two production landing tests passed. F4 attendance authorization and B6 regression suites passed (14 tests), as did the B8 report and analytics suite (7 tests).
- [ ] F6 follow-up: the production JavaScript chunk is 1,026.79 kB minified (296.55 kB gzip), above Vite's 500 kB warning threshold. Database-backed integration and enabled provider behavior remain unverified.

Files: `frontend/src/pages/school/F5Pages.jsx`, F5 route/navigation wiring, `frontend/src/services/academicApi.js`, shared API client blob support, synthetic F5 mock transport, unit tests, `frontend/e2e/f5.spec.js`, and frontend README. No backend, environment file, dependency, live data, email, deployment or Git operation was performed. Suggested owner commit after verification: `feat(frontend): add academic examination and reporting workflows`.

## 9.12 F6.1 application quality, security and performance review (2026-12-06)

- [x] Reviewed the project instructions/specifications, API contract, application route boundaries, shared API client, F5 frontend workflows and the backend authentication, tenant, role, assignment, attendance, examination, report-card, email and AI route boundaries. Frontend API wrappers align with the documented `/api` paths and request shapes. No verified integration or backend authorization defect requiring a behavior change was found in this offline pass. Protected mutations have exact-Origin and CSRF checks; tenant IDs come from authenticated principals; repositories scope records by tenant; teacher access is assignment-checked; official report issuance and mark corrections require School Admin. No live database or external provider was used.
- [x] Added route-based lazy loading for public, auth, Super Admin, School Admin, Teacher and dashboard modules, with route loading fallbacks. Split the Recharts charts into an on-demand chunk. The largest JavaScript chunk fell from 1,026.79 kB minified / 296.55 kB gzip to 443.76 kB / 124.99 kB. The main entry is 402.16 kB / 124.17 kB. The examination/report workflow chunk is 46.35 kB / 10.43 kB. No warning threshold was raised and no dependency was added.
- [x] Added an explicit regression test for production rejection of mock API mode. Fixed the lazy recovery-page test to wait for the page before interaction; frontend unit tests now pass without React `act(...)` warnings. Reviewed the large F5 module and extracted the chart code where this reduces initial route payload without broad refactoring.
- [x] Backend lint passed; backend test suite passed (95 passed, 1 existing todo). Frontend lint and `format:check` passed; all 46 frontend tests passed. Production build passed with no chunk-size warning.
- [x] All Chromium tests passed with clean exit using separately managed servers: 7 synthetic F2–F5 tests and 2 production landing/mobile tests. Added Playwright external-server options so Windows does not leave managed child servers hanging after assertions complete.
- [ ] Frontend and backend npm security audits were attempted. Both failed because the npm audit registry endpoint could not be reached; dependency vulnerability status is unverified. Retry when registry access is available.
- [x] Production mock-mode rejection verified: `VITE_ENABLE_MOCK_API=true npm run build` failed in `vite.config.js` with the explicit message “VITE_ENABLE_MOCK_API must be false for production builds.” The normal production build was rerun afterward and passed. The `createAppConfig` guard also has direct regression tests.
- [x] No local `.env` was opened or changed, and no Git command, live mutation, email, Gemini call, deployment or paid service was used.
- [ ] The previously reported MongoDB credential exposure remains a live-integration blocker until the owner rotates the exposed credential, verifies it is no longer valid, and configures a new least-privilege credential privately. Live Atlas indexes/transactions, hosted cookie/proxy behavior, email delivery, and Gemini access also remain unverified.

### F6.2 owner-assisted live integration checklist (prepared only)

Do not create live fixtures or begin these steps automatically. Use only two fictional schools, synthetic staff/student details and dates within the authorized test session. Keep credentials in private environment settings, never in chat, source, screenshots, browser output or test records.

**Owner prerequisites and approvals**

1. Rotate the MongoDB credential previously reported exposed; remove/revoke the old credential and confirm it no longer authenticates. Configure a new least-privilege application user privately. Confirm the Atlas project/cluster, TLS, database name, network access restrictions, backup expectations and intended isolated test database. Do not share the URI.
2. Confirm Node/runtime versions and private `APP_ORIGIN`, `JWT_SECRET`, cookie settings, MongoDB URI, Gmail API and Gemini settings follow the current D1 instructions in `DEPLOYMENT.md`. Confirm the real frontend origin and proxy preserve cookies, Origin and CSRF headers. No provider call was authorized as part of D1.
3. Before any index setup, inspect the isolated database's current collections/indexes and conflicts. The owner approves any index initialization or repair; no automatic index creation or data removal. Verify unique tenant/email, activation token, session, attendance, marks, enrollment, examination and report-card indexes against `DATABASE_DESIGN.md` and `API_CONTRACT.md`.
4. Explicitly approve each external side effect before it occurs: database writes/fixture creation, sending a synthetic email via the implemented hosted provider, a Gemini API call, index creation/repair, hosting changes or deployment. Use separate approvals for live data changes; this checklist authorizes none of them.

**Synthetic test records**

- School A: `CW-TEST-A`, “Classwise Synthetic School A”; School B: `CW-TEST-B`, “Classwise Synthetic School B”. Use owner-controlled test inboxes only where actual delivery has been separately approved.
- Create one School Admin and two Teachers per school (one class teacher and one subject teacher), using distinct synthetic email addresses. Do not use personal passwords or real staff accounts.
- Create one active academic session per school, one class/section and two subjects; assign class-teacher and subject-teacher permissions with explicit effective dates.
- Create two synthetic students per class with unique synthetic admission IDs, enrollments and roll numbers. Use no real identifiers, names or records.

**Execution and evidence**

1. Verify database health and documented indexes without exposing connection details. Confirm API readiness is `200` only when connected and gives no database diagnostics.
2. Verify login, session restoration, refresh, logout, activation, forgot-password acknowledgement, reset and password change. Confirm exact-Origin checks, cookie attributes, CSRF header behavior, disabled-account/suspended-school rejection and that token values never appear in API JSON/logs. Gmail acceptance testing is a separate owner-authorized action; inspect the `activation.delivered` result and never treat it as proof of inbox delivery.
3. Register both schools, provision each School Admin, activate approved synthetic accounts, then check school suspension/reactivation and session revocation. Confirm Super Admin has platform operations without routine access to academic records.
4. Create sessions, classes, subjects and class/subject teacher assignments. Verify teachers cannot create or edit School Admin-owned structure. Check dates and assignment effective windows.
5. Register/enroll synthetic students; verify search, duplicate admission rejection, transfer history and same-school ownership checks.
6. Record attendance as class teacher, submit it, verify read-only behavior, then make an approved reasoned School-Admin correction. Confirm missing records stay distinct from absence and duplicate attendance is rejected.
7. Create an examination and weighted subject maxima. Enter zero, ordinary, missing and separately absent marks; verify bounds, assignment checks, duplicate rejection and revision conflicts. Finalize only complete results and verify finalized results cannot be silently changed.
8. Generate an authorized draft, verify incomplete results cannot become official, issue an official report as School Admin, download and open the PDF, then verify the stored snapshot and authorized history. Test denial for another tenant and unauthorized teacher; verify download responses are private/no-store.
9. Test the configured Gemini integration only after the owner configures the key privately and authorizes a call. Use synthetic indicators only; confirm identifiers/raw records are not sent, quota/error behavior is truthful, and generated remarks require human review before issuance.
10. Attempt cross-school direct IDs, altered filters, unauthorized role actions and unassigned class/subject actions for attendance, students, examinations, marks, analytics, insights and reports. Confirm backend denials, not just hidden controls. Save sanitized status codes/assertions only.

Keep this checklist as a plan. F6.2 live integration is not started; update this plan only with owner-authorized results after the live checks are performed.

## 9.13 D1 production deployment preparation (2026-12-06)

- [x] Updated the root ignore policy to ignore all `.env` and `.env.*` files, including `.env.example`, while preserving local files. Updated AGENTS guidance and documented owner-run checks/untracking commands; no Git command was run.
- [x] Added `netlify.toml` for frontend production build, API proxy before SPA fallback, Node 24.23.0 and `/api` public base; added targeted config assertions. Existing centralized API client and production mock rejection remain unchanged.
- [x] Reviewed backend startup, Node engine, health readiness, MongoDB behavior, Origin/CSRF, Secure cookies, private cache headers and process-local rate limiting. Kept proxy trust disabled because hosted forwarding attribution has not been verified; documented this constraint and smoke checks.
- [x] Updated deployment procedures for exact Render/Netlify settings, sanitized hosted variable inventory, owner-only branch workflow, Gmail API/OAuth requirements, Atlas network/index preservation, rollout order, hosted tests, rollback and beta limitations.
- [ ] Pending checks: hosted Netlify-to-Render forwarding of multiple Set-Cookie headers, Origin/CSRF, refresh/logout, cache policy, Atlas access/index state, owner Gmail connectivity/message acceptance, Gemini account behavior, and dependency audit.

## 9.13 D2 Gmail API and OAuth 2.0 integration (2026-12-06)

- [x] Replace the former transport with native-fetch OAuth refresh-token exchange and Gmail `users.messages.send`; request only `gmail.send`, cache access tokens, coalesce concurrent refreshes, bound requests and avoid retrying ambiguous sends.
- [x] Build UTF-8 multipart MIME, base64url encode, preserve the branded activation/recovery templates and wire all existing account activation, invitation reissue and recovery flows through the adapter. Report Gmail API acceptance separately from confirmed inbox delivery.
- [x] Remove the former transport dependency and configuration; retain disabled/mock adapters. Add sanitized `.env.example`, Gmail connectivity and synthetic-message owner commands, and update README/deployment/stack documentation including the seven-day OAuth Testing limitation.
- [x] Backend lint passed; full backend suite passed (97 passed, 1 existing todo). Targeted mocked cases cover token refresh/cache/expiry/concurrency, MIME/base64url, accepted sends, send timeout without retry, OAuth credential/revocation errors, quota errors and bounded transient token retry. Existing activation/recovery integration tests passed.
- [ ] `npm audit --omit=dev --audit-level=high` was attempted but the npm registry audit endpoint returned an error, so security audit status is unverified. No OAuth exchange or email send was performed. Owner must run connectivity and the separately authorized synthetic test, then publish/verify OAuth consent for persistent Render use and configure the listed secrets.

Files: Gmail adapter/config/tests and owner-run scripts; backend `.env.example`, package manifest/lockfile, platform/admin API response mapping, concise activation status UI text, backend/frontend README and API/deployment/stack documentation. Suggested owner commit: `feat(backend): migrate transactional email to Gmail API`.
- [x] No `.env` file was accessed or changed; no Git commands, live DB actions, external email, Gemini calls, deployment, paid services or unrelated feature work occurred.
- [x] Local verification: Node `v24.23.0` / npm `11.21.3`; backend and frontend lint passed; frontend production build passed; both Netlify configuration assertions passed; offline index-plan rendering completed. Frontend/backend production npm audits were retried and both failed at the npm registry audit endpoint, so vulnerability status remains unknown.

Suggested owner commit after review: `chore(deploy): prepare Netlify and Render beta configuration`.

### Verification rerun notes

- Chromium clean exit: 7 synthetic tests and 2 production tests passed.
- Production mock-mode check: production build rejected the enabled mock flag; normal build restored and passed.
- Pending: npm audit results after registry access is restored.

## 10. First Codex task

Suggested owner prompt (after placing this plan in `ClassWise/docs/` and the updated `AGENTS.md` at the root):

> Read AGENTS.md and all specifications inside docs/. I have already created the ClassWise folder and initialized Git. Review the existing files without using Git. Begin only Phase 1 of docs/IMPLEMENTATION_PLAN.md. Create/update .gitignore first, set up the frontend/backend and sanitized environment examples, configure the local foundation and run relevant non-Git checks. Do not run any Git command or GitHub operation without my explicit permission; I will personally perform staging, commits, pushes, branches and PRs. Do not provision services, expose secrets or deploy without approval. If credentials are needed, tell me which variable to configure privately. Update verified checkboxes, report results and pending items, then stop for my approval before Phase 2.
