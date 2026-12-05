# Classwise — Technology Stack

> **Project:** AI-Powered Academic Management System for Small Educational Institutions  
> **Product:** Classwise — multi-tenant academic management SaaS  
> **Scope:** Three-role MVP, responsive web application; independent Student Portal deferred  
> **Audience:** Developers and AI coding agents (Codex, Claude Code, etc.)  
> **Status:** Synchronized with current project scope and selected deployment targets; proposed supporting choices remain subject to review  
> **Updated:** 2026-12-04

## 1. Purpose and decision status

This document defines the technical direction for Classwise: the technologies to use, their responsibilities, selection rationale, compatibility policy and integration boundaries. It does not authorize application development or specify every feature, database field, API endpoint or deployment setting.

Read alongside:

- [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md): agreed product scope, roles and architectural principles.
- [FRONTEND_DESIGN_SPEC.md](FRONTEND_DESIGN_SPEC.md): actual Figma specifications and UI acceptance criteria.
- [FEATURES.md](FEATURES.md): current three-role MVP, permissions, workflows and acceptance criteria.
- [DATABASE_DESIGN.md](DATABASE_DESIGN.md): MongoDB collections, relationships, indexes and tenant boundaries.
- [DEPLOYMENT.md](DEPLOYMENT.md): selected hosting, environment configuration, budget and deployment verification.
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md): phased development tasks and progress.
- [AGENTS.md](../AGENTS.md): mandatory repository-level instructions, including owner-controlled Git operations.

All seven project specifications are located in `ClassWise/docs/`; `AGENTS.md` is at the repository root. Follow the latest explicit owner decisions and relevant domain specifications. Verify the actual repository contents before implementation; report unresolved conflicts rather than guessing.

Decision labels used throughout:

- **Established:** explicitly approved by the owner or recorded as a current decision in the relevant project specification.
- **Proposed default:** a recommended implementation choice introduced by this document; accept as the working choice only once this stack is approved. If the repository already has a compatible implementation, inspect it before introducing a replacement.
- **Open:** not selected; do not silently choose a provider, paid service or major alternative.

Prefer a small, understandable dependency set. Do not introduce enterprise infrastructure merely because Classwise is a SaaS product. Prioritize free and open-source libraries and approved free-tier services; target zero additional service fees for the synthetic-data college demonstration within applicable quotas. Do not introduce paid APIs, premium libraries, subscriptions, billable resources or automatic upgrades without explicit owner approval. Verify provider limits and licenses before implementation or deployment.

## 2. Technology stack at a glance

| Layer | Technology | Status | Responsibility |
| --- | --- | --- | --- |
| Frontend | React.js, JavaScript, HTML5, CSS3 | Established | Public pages, dashboards and academic workflows |
| Build tooling | Vite | Proposed default | Development server, bundling and production build |
| Routing | React Router | Proposed default | Public/protected routes and nested role layouts |
| Styling | CSS Modules + global CSS custom properties | Proposed default | Reproduce Figma without an imposed component-library appearance |
| Client state | React hooks and Context | Proposed default | Local UI and authenticated user state |
| HTTP client | Native Fetch API | Proposed default | Centralized REST API access |
| Forms | React Hook Form + Zod | Proposed default | Form state, validation and clear error messages |
| Charts | Recharts | Proposed default | Academic charts and responsive analytics |
| Icons | Lucide React, only where needed | Proposed default | Simple consistent icons where Figma permits them |
| Fonts | Inter; Plus Jakarta Sans | Established by Figma spec | Body/interface; headings and display numbers |
| Backend runtime | Node.js | Established | Server-side JavaScript |
| Backend framework | Express.js | Established | REST API, middleware and request handling |
| Database | MongoDB Atlas (M0 Free target) | Established | Persistent school and academic records |
| ODM | Mongoose | Established | Data models, schema validation and database access |
| API validation | Zod | Proposed default | Explicit request validation at the server boundary |
| Authentication | JWT | Established | Signed authentication tokens |
| Password hashing | bcrypt | Established | Secure password hashing and verification |
| Security middleware | Helmet, CORS, express-rate-limit, cookie-parser (if cookie transport is selected) | Proposed default | Headers, origin controls, rate limiting and cookie parsing |
| AI | External LLM API | Established; provider open | Human-reviewed insights and draft remarks |
| PDF reports | PDFKit | Established | Server-side PDF report-card generation |
| Email | Gmail API over HTTPS with native Node.js `fetch` | Owner-selected provider | Activation invitations, reissue and password recovery; disabled/mock modes remain available |
| Logging | Structured server logger (Pino proposed) | Proposed default | Operational diagnostics without sensitive records |
| Unit/integration tests | Vitest, React Testing Library, Supertest | Proposed default | Frontend, domain and HTTP tests |
| End-to-end tests | Playwright | Proposed default | Critical browser workflows and UI checks |
| Quality tooling | ESLint, Prettier | Proposed default | Consistent, maintainable JavaScript |
| Package manager | npm | Proposed default | Dependency installation and lockfiles |
| API testing | Postman | Established | Manual endpoint verification |
| Design | Figma | Established | Visual source of truth |
| Source control | Git, GitHub | Established; owner-operated | Versioning and collaboration; agents may not execute Git commands without explicit permission |
| Editor / agent | VS Code, Codex | Established | Development and assisted implementation |
| Frontend hosting | Netlify Free | Established | Static React/Vite SPA hosting |
| Backend hosting | Render Free | Established | Node.js/Express web service |
| Email and AI providers | Not selected | Open | Approved free-tier service or mock adapter; finalize separately |

## 3. Architecture and technical principles

Use a conventional MERN client-server architecture with a modular monolith backend for the MVP. This is a proposed architecture detail compatible with the established high-level diagram in `PROJECT_OVERVIEW.md`. Each module can have independent routes, services and tests without requiring a separate deployed service.

```mermaid
flowchart TD
    U[Browser: public pages / Super Admin / School Admin / Teacher] --> F[React + Vite frontend]
    F <-->|HTTPS / JSON REST API| B[Node.js + Express backend]
    B --> S[Authentication, authorization, validation]
    S --> D[Academic and school services]
    D <-->|Mongoose| M[(MongoDB Atlas)]
    D <-->|Minimized indicators| A[LLM provider adapter]
    A <-->|External API| L[LLM service]
    D --> P[PDFKit report generation]
    B --> E[Email adapter if approved]
```

- Browser communicates with the backend, never directly with MongoDB or the external LLM service.
- Authoritative permissions and academic calculations are server-side.
- A single backend serves the three authenticated MVP roles: Super Admin, School Admin and Teacher. Shared logic is not duplicated into separate applications. Staff-side student records remain essential; no student login, account, dashboard or self-service portal is implemented in this MVP.
- Separate business logic, persistence, HTTP handlers and external service adapters. No microservices, message broker, Redis or Kubernetes required by the initial stack.
- Keep provider credentials server-side and keep domain logic independent of third-party AI/email SDKs.
- External service failure must not disable attendance, marks, results or ordinary report generation.

## 4. Frontend stack

### 4.1 React and Vite

**React** is the UI framework. Use functional components, hooks and composition. The proposed default is a single React SPA with public layouts and role-based authenticated layouts, built using **Vite**.

Use modern JavaScript (ES modules, async/await, JSX). TypeScript is not part of the established stack; do not migrate to it without an explicit decision. Use the repository's existing conventions if compatible.

Vite supplies local development, a build pipeline and environment-variable handling. Never put a secret in a `VITE_` variable: such variables are exposed to browser code. A public API base URL is an acceptable example. Use the dev proxy or a configured API origin when needed.

### 4.2 Routing and state

Use **React Router** for shared layouts, nested pages, not-found screens and navigation. It should support distinct public, authentication, Super Admin, School Admin and Teacher routes. Student detail views belong to authorized staff workspaces, not a separate student portal. Use the proposed page/route inventory in `IMPLEMENTATION_PLAN.md` and the feature contract; do not invent unsupported routes or implement deferred student authentication.

- A common login routes users based on the authenticated server response, not a client-selected role. Public signup is excluded; staff accounts are provisioned by authorized administrators. Account activation/recovery details remain subject to the approved lifecycle.
- Client route guards improve UX but do not enforce authorization. Every protected request must be authorized server-side.
- Use React local state for component interactions and Context for small shared concerns such as the current authenticated user. Do not store passwords or authentication secrets in Context, browser storage or logs.
- Use a central API client built on `fetch`; normalize errors, support cancellation and handle unauthorized responses. Do not add Axios and a second HTTP client in parallel.
- TanStack Query may be considered if remote-data caching, invalidation and request deduplication become complex; it is not a baseline dependency. If selected, clear or partition all caches on identity/school changes and logout. Redux is not needed by default.

### 4.3 Styling and design fidelity

The proposed styling choice is **CSS Modules** for component-scoped styles and **global CSS custom properties** for the Figma tokens. This avoids introducing Material UI, Bootstrap or a default framework look that conflicts with our existing designs. Tailwind is an alternative only if explicitly approved and configured to the same tokens; it is not part of this baseline.

Follow `FRONTEND_DESIGN_SPEC.md` for actual dimensions, typography, states and responsive guidance. In particular, preserve the observed differences between public marketing buttons, authentication controls and internal application controls. Do not substitute a generic dashboard template or redesign the UI. Reproduce approved Figma screens faithfully; for required screens without dedicated frames, extend the same theme, tokens, shared components and public/auth/dashboard layout patterns. Do not wait for a new Figma design for every required page. Document meaningful adaptations, and preserve verified mobile layouts while adapting missing or incomplete layouts consistently.

Fonts: Plus Jakarta Sans 600/700 and Inter 400/600. Obtain licensed assets from official sources; self-hosting is a proposed default to avoid third-party font requests. Do not assume font files are bundled with the design handoff. Use shared accessible components for buttons, fields, cards, dialogs, tables, sidebars and charts. Use semantic HTML and responsive Flexbox/Grid. Support keyboard navigation and clear focus states.

### 4.4 Forms, charts and icons

- **React Hook Form:** form values, submission and field-level errors. Use **Zod** for straightforward client-side validation. Server-side validation remains mandatory; client validation is not a security control.
- **Recharts:** bar/line charts and related academic summaries where needed. Style chart colors, labels, spacing and axes using the Figma system; provide textual values or an accessible table alternative. Do not generate a chart with misleading scales. Simple decorative Figma previews can remain CSS/SVG instead of importing a chart library on public pages.
- **Lucide React:** optional outline icons for controls without specified icon assets. Preserve actual Figma circles, glyphs, wordmark and existing icon shapes where visible. Do not replace the approved branding with generic iconography.
- Use ordinary accessible tables for MVP records. A heavy grid component is not required. Pagination/filtering should be server-backed for large datasets.

## 5. Backend stack

### 5.1 Node.js and Express.js

Node.js provides server-side JavaScript; Express provides routing, request middleware and HTTP responses. Use a supported Node LTS release and compatible stable Express major. Use ES modules if creating new packages; do not mix CommonJS and ESM arbitrarily in existing code.

Suggested modules: authentication, schools, users, students, teachers, classes/subjects/sessions, attendance, examinations/results, report cards, analytics/AI, demo requests. These are illustrative code boundaries, not an expanded feature scope. The definitive workflows belong in `FEATURES.md`.

Keep controllers focused on HTTP handling, services on domain logic, and models/data access on persistence. Authentication and role/school ownership checks must be applied before protected business operations, including bulk changes and PDF exports. Centralize error handling; avoid returning stack traces and database internals to clients. Use Zod to validate and normalize allowlisted bodies, route params and query parameters. Reject or safely handle unexpected properties; never pass arbitrary request objects as MongoDB query filters or updates.

### 5.2 REST API conventions

Proposed defaults: JSON REST endpoints under a common `/api` prefix (versioning strategy to be finalized), meaningful HTTP status codes, predictable error objects, explicit request/response shapes, server-side pagination and allowlisted filtering/sorting. Use HTTPS in hosted environments.

Keep client and server contracts aligned. Do not create endpoints simply because a mockup shows a control. `FEATURES.md` and later API decisions define behavior, names and permissions. Do not rely on arbitrary frontend-supplied school IDs, user IDs or roles as proof of authorization.

### 5.3 Deterministic academic logic

The backend calculates attendance percentages, totals, percentages, grades and academic indicators from authorized records using explicit rules and tested rounding. Do not use an LLM to compute official results or decide which marks to publish. Exact grading rules, absence treatment, academic thresholds and school calendar/time-zone policy are unresolved domain decisions, to be defined in the feature and database documents. Do not hard-code a grading scheme into a UI component.

## 6. Database — MongoDB and Mongoose

MongoDB stores schools, account and role relationships, student/teacher records, academic structure, attendance, examination marks and published report-card information. Mongoose supplies models, validations, query interfaces and index definitions.

A shared database with tenant-scoped collections is the selected MVP direction documented in `DATABASE_DESIGN.md`; follow its proposed collection structure and constraints, with unresolved schema policies explicitly identified. Use a school identifier on tenant-owned documents where appropriate and derive/verify school scope on the backend. Platform-level collections may have different ownership rules. Enforce school boundaries for individual queries, aggregation, joins/population, indexes, reports, bulk operations and background jobs. Make uniqueness constraints school/session-aware where business rules require it. Do not depend on filtering a global result in frontend code.

- Apply database-level constraints and unique indexes in addition to application validation where applicable.
- Explicitly check references belong to the same tenant; an ObjectId alone grants no access.
- Use atomic operations or transactions where multi-record consistency requires them. MongoDB transactions require a suitable replica-set/sharded deployment; ensure test and production capabilities match before relying on them.
- Plan data migration and index changes deliberately. Do not enable destructive schema resets in production.
- MongoDB Atlas M0 Free is the selected hosted database target for development/demonstration. Use a separate local or isolated test database when appropriate, especially for automated integration tests; never point destructive tests at hosted demo or production records. Verify Atlas quota, availability, TLS, network allowlisting and scoped database credentials under `DEPLOYMENT.md`.
- Use separate development, test and production databases and credentials. Seed only synthetic school/student data. Never copy production educational records into a local demo.

Collection definitions, references, indexes, lifecycle rules and retention policies belong in `DATABASE_DESIGN.md`.

## 7. Authentication, authorization and security

**JWT and bcrypt** are established. Proposed JWT library: `jsonwebtoken` or an existing compatible maintained library, not a custom token implementation. Use bcrypt's asynchronous hash/compare operations; benchmark an appropriate cost, avoid silent password truncation (bcrypt's input limit is 72 bytes) and never store or log plaintext passwords.

### 7.1 Authentication design

Recommended browser session approach: short-lived signed access JWT transported using HttpOnly cookies; Secure in hosted HTTPS environments; appropriate SameSite settings; protected refresh/session renewal and server-side revocation strategy if persistent sign-in is required. Avoid browser localStorage/sessionStorage for tokens. Cookie-based authentication requires CSRF defenses on state-changing operations (including relevant auth endpoints), careful origin checks and an explicit credentialed-CORS policy when cross-origin deployment is necessary. SameSite is defense in depth, not a complete CSRF solution. Never use a wildcard allowed origin with credentials.

This is a proposed direction; exact access/refresh transport, token claims, lifetimes, rotation/revocation, key management, password policy and recovery/activation lifecycle must be agreed before authentication implementation. Do not present an unresolved session design as working authentication. Validate token signature, allowed algorithm and expiry and intended issuer/audience as applicable; never trust an unverified decoded token. Re-check account/tenant status and authorization for protected actions as needed, especially after role or membership changes. Login must not permit self-assignment of an elevated role.

### 7.2 Authorization and tenant isolation

Centralize backend policy enforcement for the three authenticated MVP roles. Super Admin handles school registration, School Admin provisioning, school status and platform usage without routine access to student records. School Admin manages their own school, including classes, subjects, student records and teacher assignments. Teacher access is limited to authorized class/subject assignments, including individual student records, attendance, marks, insights and authorized report-card generation. Under the proposed permission model, class teachers may review complete results and generate draft reports, subject teachers may edit only assigned subject marks, and School Admin approves official issue. Teachers do not create classes, register students or provision accounts by default. Class-teacher and subject-teacher permissions are assignments, not distinct login roles. Follow `FEATURES.md` for precise permissions, publication state and draft/official report-card boundaries. Maintain student records separately from login accounts; do not create student auth routes, accounts, tokens or student-facing authorization in advance. Verify tenant scope and permissions together, including on direct record-ID access, search, aggregation and downloads. Deny by default.

### 7.3 Supporting controls

Proposed middleware: `helmet` for defensive HTTP headers (configure CSP for actual assets), `cors` for explicit origin policy, `express-rate-limit` for abuse controls, `cookie-parser` only if the final cookie strategy requires it. Review proxy configuration before IP-based limits; distributed rate limiting is not assumed until needed.

Use server input validation, output encoding, appropriately bounded request sizes, restricted database users, TLS and secret management. Rate-limit login, recovery, public demo forms and expensive AI operations. Implement non-enumerating recovery responses, expiring single-use recovery tokens and safe email handling if recovery is in scope; provider and delivery details remain open. Do not expose internal errors or sensitive logs. Audit important academic and authorization changes as defined in the feature and database specs. Security middleware alone does not establish compliance or production readiness.

## 8. AI integration

Use an external LLM API through a dedicated backend adapter. No provider, model name, SDK, price plan or account has been chosen. OpenAI, Gemini or other approved providers may be evaluated later against cost, reliability, privacy and structured output capability. Do not add multiple provider SDKs or introduce a paid service without approval. Prefer an approved free-tier provider for synthetic demonstration data, or a mock adapter; a local model may be evaluated if resources permit. A free tier does not guarantee suitability for real student data.

Intended flow:

1. Authorize the request and retrieve school-scoped academic records.
2. Calculate attendance and performance indicators deterministically.
3. Identify observations through documented rule-based thresholds.
4. Send only minimal, de-identified indicators to the approved LLM adapter. Never send names, admission IDs, school identifiers, credentials, unnecessary details or raw student records. Use only synthetic data for development and free-tier AI demonstrations; de-identification alone does not establish privacy compliance.
5. Validate the returned structured content against a schema; constrain prompt input, token budget, output length, request timeout and retry behavior. Treat both user-supplied text and model output as untrusted. The LLM has no database tools or privileged actions.
6. Present drafts to authorized staff for review; do not automatically publish remarks or make decisions affecting students.

Use a fake/mock adapter with synthetic fixtures for local development and automated tests. If the provider fails or output is invalid, return a safe unavailable/try-again state while still showing verified deterministic data. Define AI thresholds, prompt format, human approval workflow, retention/provider terms, budgets and fallback details in later specifications. A vector database, RAG, fine-tuning, predictive ML and agents with tool access are not required for this MVP.

## 9. Report cards and notifications

**PDFKit** generates report cards on the server from approved authorized data and deterministic calculations. Reuse document templates and licensed fonts. Handle pagination and long labels, and test output with synthetic records. Verify access at generation and download, avoid public predictable file URLs, and avoid logging report contents. Prefer streaming PDFs where practical; generate PDFs on demand from authorized records or immutable issued snapshots as defined in the feature/database specifications. Render storage is ephemeral; do not use it as persistent report storage. Distinguish draft preview from official issue and follow the staff-controlled distribution workflow; student self-service downloads are deferred. Do not choose a second PDF library or cloud storage service without need.

Transactional email for approved account activation, invitation reissue and password recovery uses the Gmail API over HTTPS with OAuth 2.0. Request only `https://www.googleapis.com/auth/gmail.send`; do not request inbox read or modify scopes. Node's native `fetch` avoids an email SDK dependency. Construct UTF-8 multipart MIME from approved templates, base64url encode it, bound request timeouts and never retry ambiguous send failures. Gmail API acceptance is not confirmation of inbox delivery. Keep disabled/mock modes for tests and environments awaiting owner verification. Do not add SMS, WhatsApp or parent messaging.

## 10. Tooling, repository and dependencies

Repository structure (root and documentation location confirmed; application folders and tooling to be created/verified during Phase 1):

```text
ClassWise/
  .git/                       # already initialized by owner
  AGENTS.md
  docs/
    PROJECT_OVERVIEW.md
    TECH_STACK.md
    FRONTEND_DESIGN_SPEC.md
    FEATURES.md
    DATABASE_DESIGN.md
    DEPLOYMENT.md
    IMPLEMENTATION_PLAN.md
  frontend/
    .env.example              # public placeholders
    .env                      # local, ignored if created
    src/
      components/            # shared UI
      layouts/               # public/auth/application shells
      features/              # feature modules
      pages/
      services/              # API client
      styles/                # design tokens and global CSS
    package.json
    package-lock.json
  backend/
    .env.example              # non-secret placeholders
    .env                      # local secrets, ignored if created
    src/
      config/
      middleware/
      modules/               # routes, services, persistence by domain
      integrations/          # AI and email adapters
      utils/
    tests/
    package.json
    package-lock.json
  .gitignore
  README.md
```

Use Git/GitHub for owner-controlled versioning and npm for dependencies. The owner has already created `ClassWise/` and initialized Git; do not repeat `git init`. Separate frontend/backend packages and lockfiles are the proposed deployment-compatible default; inspect the existing repository and align any alternative with `DEPLOYMENT.md`. Prepare package manifests and lockfiles for the owner to commit. **Do not execute any Git command, including read-only commands, without explicit owner permission.** All staging, commits, pushes, branches, pull requests, merges and other repository write operations are performed by the owner. Do not bypass this policy with scripts, GitHub CLI, APIs, MCP or direct `.git/` manipulation. Review scripts before execution and ask the owner to perform required Git verification. Do not mix package managers or duplicate dependency graphs without reason. Use npm scripts with consistent names such as `dev`, `build`, `start`, `lint`, `test`; these are proposed conventions, not existing scripts. VS Code and Codex are development tools, not runtime dependencies. Postman supports manual API verification using non-secret environment templates and fictional records.

### Candidate package list (install only when needed)

| Package | Location | Purpose |
| --- | --- | --- |
| `react`, `react-dom`, `vite`, `@vitejs/plugin-react` | Frontend | React SPA and build tooling (Vite/plugin development dependencies) |
| `react-router-dom` (or current documented React Router package) | Frontend | Routing |
| `react-hook-form`, `zod`, `@hookform/resolvers` | Frontend | Form validation |
| `recharts`, `lucide-react` | Frontend | Charts and optional icons |
| `express`, `mongoose` | Backend | HTTP and MongoDB data modelling |
| `jsonwebtoken`, `bcrypt`, `zod` | Backend | Token handling, password hashing, validation |
| `helmet`, `cors`, `express-rate-limit` | Backend | Defensive middleware |
| `cookie-parser` | Backend, conditional | Cookie parsing if the approved auth design needs it |
| `pdfkit` | Backend | Reports |
| `pino` | Backend | Structured logs; redact sensitive fields |
| `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `supertest`, `@playwright/test`, `eslint`, `prettier` | Appropriate development packages | Tests and quality tooling |

Native Node.js `fetch`, environment loading and watch capabilities may reduce dependencies. No separate HTTP client, date utility, state framework, component framework or email SDK is mandatory. Check maintained alternatives, licenses, peer dependencies, package provenance and security advisories before installing. Never install every candidate package simply because it is listed.

## 11. Version and compatibility policy

No repository manifests or installed dependency versions were provided or inspected for this specification. The following are **proposed baseline major versions**, not a generated lockfile or a claim that the app builds. Use supported stable patched releases within the selected range, verify compatibility and prepare the actual resolved manifests and lockfiles for the owner to commit when implementation begins.

| Technology | Proposed baseline | Notes |
| --- | --- | --- |
| Node.js | 24.x LTS | Use a common supported patched version across local, CI and production. |
| React / React DOM | 19.x | Keep the two versions aligned; check chart/router peer dependencies. |
| Vite | 8.x | Verify supported Node range and compatible React plugin. |
| Express | 5.x | Follow v5 middleware, routing and error handling behavior. |
| MongoDB / Mongoose | Compatible supported server + ODM pair | Mongoose 9.x is a candidate; select server/driver/ODM versions together after checking the official matrix. |
| Other libraries | Supported stable releases | Select after peer/runtime/license/security checks; no invented patch versions. |

The Node 24 LTS, React 19, Express 5 and Vite 8 baseline was checked against official release/guide documentation on the date of this spec. This does not constitute installation or compatibility testing of the entire stack. Pin the actual Node runtime with an appropriate repo convention (e.g. `.nvmrc`/`.node-version` plus package engines), and document exact installed package versions in manifests and lockfile. Use `npm ci` for reproducible installs from a committed lockfile. Review advisories and transitive dependencies; do not blindly force major upgrades or use prerelease versions. Update this document when a major decision changes.

## 12. Configuration and deployment boundaries

Configuration names below follow `DEPLOYMENT.md`; exact authentication/AI adapter settings remain open. Create the root `.gitignore` before installing dependencies or creating environment files. Maintain separate `frontend/.env.example` and `backend/.env.example` with safe placeholders; actual local `.env` files and secret variants must be ignored. Never overwrite existing environment files without permission, ask for secrets in chat, or print credential values. The owner supplies real secrets privately. Validate mandatory config at server startup. Ignore dependency/build/log/cache output, private keys, dumps and generated private report PDFs, but preserve manifests, lockfiles and sanitized examples for the owner to commit. Ask the owner to verify Git ignore/tracking status; do not run Git commands without explicit permission. If a secret has already been tracked or leaked, report it and coordinate rotation/revocation; ignoring a file does not remove its history.

| Variable (example) | Location | Meaning |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Frontend, public | `/api` with proposed Vite/Netlify proxy; otherwise approved API origin |
| `NODE_VERSION` | Hosting configuration | Selected compatible Node 24.x patch |
| `NODE_ENV`, `PORT` | Backend | Environment and server port |
| `MONGODB_URI` | Backend, secret | Database connection string |
| `JWT_SECRET` or signing-key settings | Backend, secret | JWT signing configuration; depends on approved scheme |
| `APP_ORIGIN` | Backend | Exact approved browser application origin; local Vite origin or actual Netlify HTTPS origin |
| `APP_ENV`, `LOG_LEVEL` | Backend | Proposed environment safety guard and optional log level; redact secrets |
| `AI_PROVIDER`, `AI_MODEL` | Backend | Selected provider and model, when configured |
| `AI_API_KEY` | Backend, secret | Provider credential, when configured |
| `EMAIL_PROVIDER`, `EMAIL_FROM_NAME`, `EMAIL_FROM_ADDRESS`, `EMAIL_TIMEOUT_MS` | Backend | Gmail API delivery mode, sender and bounded timeout |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` | Backend, secret | OAuth credentials for the sender account; never expose in frontend |

Local setup: Node/npm, separate frontend and backend dev processes, isolated local/test MongoDB or approved Atlas development database, mock AI and email. Selected deployment targets: Netlify Free (frontend), Render Free (backend) and MongoDB Atlas M0 Free (database). Target zero additional service fees within verified quotas. Keep backend secrets in Render and only public build-time frontend configuration in Netlify. Use the proposed local Vite proxy and production Netlify `/api` proxy only after validating forwarding, cookies, CSRF, private response caching, PDF downloads and Render cold-start/timeout behavior. Do not assume cross-site cookies work or weaken authentication if the proxy fails. Actual URLs, region, account-specific limits, backup schedule, CI/CD settings and email/AI provider details remain open; follow `DEPLOYMENT.md`. Do not provision or deploy resources without owner authorization.

## 13. Testing and acceptance expectations

Use Vitest for pure functions and service tests; React Testing Library for component behavior; Supertest for HTTP endpoints; Playwright for critical user journeys and screenshot comparisons. Postman is complementary, not a replacement for automated tests. Use isolated test data, reset test state safely and never point tests at production. Mock external AI/email in automated tests. Use a real isolated MongoDB test instance when testing indexes, tenant scoping and transaction behavior; avoid relying only on mock models.

Minimum technology-related checks before calling a module ready:

- [ ] Clean dependency installation and successful production build.
- [ ] Lint and tests pass; no unexplained runtime/browser errors.
- [ ] Figma design tokens, shared components and responsive behavior match the design handoff.
- [ ] Server denies unauthenticated and unauthorized requests across all roles, including cross-tenant IDs, exports and search.
- [ ] Academic calculations are tested against defined rules, including boundaries and missing/invalid data.
- [ ] Results/report cards obey publication and ownership rules; PDF opens correctly with synthetic fixtures.
- [ ] AI failure is handled safely; no sensitive student data is sent; AI remarks require human review.
- [ ] Secrets, tokens, raw records and report contents do not appear in client bundles, source control or logs.
- [ ] Loading, empty, error and inaccessible/unauthorized states are tested; essential flows are keyboard accessible.

These are quality gates, not evidence that implementation or testing has already occurred.

## 14. Decisions still open

| Decision | Destination |
| --- | --- |
| Approve proposed supporting libraries and runtime baseline; confirm against actual repo | TECH_STACK.md / manifests |
| Exact JWT transport, expiry, refresh/revocation and recovery policy | FEATURES.md and security implementation notes |
| Fine-grained assignment permissions, academic rules, publication workflows, AI thresholds (three active roles already established) | FEATURES.md |
| MongoDB server/ODM compatibility, implementation of documented schema/indexes, transaction strategy and unresolved retention policies | DATABASE_DESIGN.md |
| AI model/provider, pricing limits, data-processing terms, prompt/output contracts | FEATURES.md / TECH_STACK.md |
| Email provider and sender configuration | DEPLOYMENT.md |
| Actual deployment URLs, regions, proxy/session verification, environment separation, CI/CD, storage and backup details (Netlify/Render/Atlas M0 already selected) | DEPLOYMENT.md |
| Exact routes/API contracts and unresolved UI behavior | FEATURES.md / FRONTEND_DESIGN_SPEC.md |

Do not treat an open choice as approved just because an example is shown in this document.

## 15. Instructions for Codex and other coding agents

1. Read root `AGENTS.md`, `docs/PROJECT_OVERVIEW.md`, this file, `docs/IMPLEMENTATION_PLAN.md` and the relevant design/feature/database/deployment specifications before modifying code. Inspect actual manifests, lockfiles, source and scripts using ordinary file tools.
2. Use the established MERN/JavaScript foundation. Once approved, use the proposed supporting stack unless existing compatible choices make replacement wasteful. Report material conflicts instead of silently changing architecture.
3. Work only on the approved phase or module, update checkboxes only for verified tasks and stop for owner approval before proceeding. Do not initialize, install or implement the whole application from documentation alone. The folder and Git initialization are already completed by the owner.
4. Keep shared UI tokens and component variants faithful to `FRONTEND_DESIGN_SPEC.md`. Derive required pages without dedicated Figma designs from the existing theme and reusable patterns. Do not use generated images as functional UI or invent unsupported Figma interactions.
5. Introduce dependencies incrementally, only where necessary. Use official maintained packages and verify peer/runtime support before installation. Do not silently add paid services, new frameworks, databases or infrastructure.
6. Keep all privileged and tenant-scoped operations server-side. Never transmit real student data to external AI or use it in examples/tests. No hard-coded credentials or secrets.
7. Keep academic calculations deterministic; review AI outputs with authorized human approval. Do not replace the approved product scope with chatbot/RAG or predictive ML features.
8. Run relevant tests and report verified outcomes, blockers, assumptions and any decisions requiring approval. Do not claim code, integration or deployment is working without evidence.
9. Update documentation and manifests together when an approved technology decision changes.
10. Enforce the three-role MVP; do not implement student login or self-service portal, public signup or other deferred features. Preserve basic student records for authorized staff workflows.
11. Follow the strict environment and Git rules in root `AGENTS.md`. No Git command without explicit owner permission, and all repository write operations are owner-only. Report changed files, non-Git test results, blockers and owner actions; suggest commit messages only.
12. Use the approved free-tier hosting targets and no-additional-cost goal. Do not enable billable services or deploy without explicit authorization.

## 15.1 B10.1 Gemini integration decision

The Gemini adapter uses Node 24's built-in `fetch` against the Gemini Interactions REST endpoint; no Google SDK or extra dependency is added. The configured demonstration model is `gemini-3.8-flash`, selected because current official documentation describes structured JSON output and lists free-tier availability. It remains optional: disabled and labelled mock modes are supported. The adapter has server-side allowlisting, a structured JSON schema, output validation, bounded timeout/output tokens and one retry only for transient unavailability. Reconfirm model availability, free-tier quota and provider terms at B10.2 before a real request; no real student data may be used.

## 16. Official documentation

Core compatibility/release sources checked 2026-12-04:

- [Node.js release schedule](https://nodejs.org/en/about/previous-releases) · [Node 24.23.0 LTS release](https://nodejs.org/en/blog/release/v24.23.0)
- [React versions](https://react.dev/versions)
- [Vite getting started and runtime requirements](https://vite.dev/guide/) · [Vite 8 release](https://vite.dev/blog/announcing-vite8.html)
- [Express 5 migration guide](https://expressjs.com/en/guide/migrating-5/)
- [Mongoose/MongoDB compatibility matrix](https://mongoosejs.com/docs/compatibility.html)

Implementation references (consult current guides before adopting packages):

- [React Router](https://reactrouter.com/) · [React Hook Form](https://react-hook-form.com/) · [Zod](https://zod.dev/) · [Recharts](https://recharts.org/) · [Lucide](https://lucide.dev/)
- [MongoDB documentation](https://www.mongodb.com/docs/) · [PDFKit](https://pdfkit.org/) · [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) · [Express security best practices](https://expressjs.com/en/advanced/best-practice-security.html)
- [Vitest](https://vitest.dev/) · [Testing Library](https://testing-library.com/) · [Playwright](https://playwright.dev/) · [ESLint](https://eslint.org/) · [npm documentation](https://docs.npmjs.com/)

---

**Summary:** Classwise uses React, Node.js, Express and MongoDB as its established technical foundation. The proposed supporting stack favors small reusable components, deterministic academic logic, strict school-wise access controls and a replaceable AI adapter. The three-role MVP, staff-managed student records, deferred student portal, Netlify/Render/Atlas M0 deployment targets and owner-controlled Git policy are synchronized with the current project specifications. Supporting library choices remain proposed; provider selection, authentication lifecycle, grading rules and unresolved implementation details remain separate decisions. No application code, installation or deployment is implied by this update.
