# Classwise — Deployment & Operations Specification

> **Project:** AI-Powered Academic Management System for Small Educational Institutions  
> **Audience:** Developers and AI coding agents (Codex, Claude Code, etc.)  
> **Revision:** 2026-12-04  
> **Status:** Hosting platforms confirmed; deployment configurations proposed. Synchronized with the current three-role MVP, `ClassWise/docs/` layout, phase-wise implementation plan and owner-controlled Git policy. No live services, repository connection, secrets, cluster or deployment have been provisioned by this document.

## 1. Purpose and source of truth

This document explains where Classwise will run, how to configure and deploy it, how to connect its components securely, and how to verify the hosted MVP. It is a deployment handoff, not a request to start coding, create accounts, deploy services or incur charges.

This file belongs at `ClassWise/docs/DEPLOYMENT.md`. Read the root [AGENTS.md](../AGENTS.md) first; it defines mandatory agent instructions, including the owner-controlled Git workflow. Read the related specifications before implementation:

- [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md): product vision and boundaries.
- [FEATURES.md](FEATURES.md): current functional scope and role/assignment permissions.
- [TECH_STACK.md](TECH_STACK.md): MERN foundation and proposed supporting libraries.
- [DATABASE_DESIGN.md](DATABASE_DESIGN.md): collections, tenant ownership, indexes and integrity.
- [FRONTEND_DESIGN_SPEC.md](FRONTEND_DESIGN_SPEC.md): actual Figma UI/UX handoff.
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md): phase dependencies, acceptance gates and verified progress.

**Current MVP:** Super Admin, School Admin and Teacher are the only authenticated roles. Students are staff-managed academic records, not login accounts. The independent Student Portal is deferred. Hosting must support staff-managed attendance, marks, authorized report-card generation and human-reviewed AI insights. Do not add deferred modules while deploying.

**Confirmed:** Netlify for frontend; Render for backend; MongoDB Atlas for hosted database; Git/GitHub and npm as the planned development workflow. **Proposed defaults:** single static site, single Free Render Web Service, one Atlas M0 cluster for the hosted synthetic demo, same-origin proxy, deployment from the `main` branch, separate npm packages and health endpoints. Verify the existing repository using ordinary file-reading tools before applying any example. The owner has already created `ClassWise/` and initialized Git; do not initialize it again. Phase 1 prepares the local foundation and safe configuration; Phase 12 covers final testing and owner-authorized deployment. Earlier cloud setup, if needed (for example an isolated Atlas development database), requires separate explicit owner approval. Do not advance phases without approval.

## 2. Hosting selection and zero-cost target

| Layer | Platform / technology | Planned tier | Responsibility |
| --- | --- | --- | --- |
| Frontend | Netlify | Free | React/Vite static assets and SPA routing |
| Backend | Render | Free Web Service | Node.js/Express REST API, authorization, business logic, PDF generation, AI adapter |
| Database | MongoDB Atlas | M0 Free | Persistent school and academic data via Mongoose |
| Source code | GitHub | Free | Version control, PRs and release commits |
| AI | External LLM API, provider/model TBD | Approved free tier only, or mock | Human-reviewed insights and remarks |
| PDF | PDFKit | Open-source | Server-side PDF generation; no external PDF service |
| Email | Mock or approved HTTPS email provider | Optional/free | Account/recovery/demo-contact delivery only if approved |
| Domains/TLS | Provider subdomains and managed HTTPS | Included | No custom domain purchase required |

Target **₹0 in additional service fees** for development and the college demonstration. This is a conditional budget, not a guarantee of unlimited or production-grade hosting. Existing hardware/internet and any existing development-tool subscriptions are excluded. Do not enable paid infrastructure, custom domains, backup subscriptions, automatic paid credit top-ups or paid AI usage without explicit approval. Review actual account plans, regions and usage controls before provisioning.

### 2.1 Provider limits (official documentation checked 2026-12-04)

| Provider | Documented constraint | Design response |
| --- | --- | --- |
| Netlify Free, credit-based plans | 300 credits/month; published meter rates include 15 credits per successful production deploy, 20 credits/GB bandwidth and 2 credits per 10,000 web requests. Older accounts may have legacy terms. [R1–R2] | Monitor credits, use local tests and selective production releases, minimize assets and redundant requests. Free plan cannot purchase additional credits; check exhaustion behavior/dashboard. Proxy traffic also consumes site usage. |
| Render Free Web Service | Sleeps after 15 minutes without inbound traffic; wake-up may take around a minute. 750 free instance hours per workspace per calendar month. Bandwidth/build quotas and service-initiated traffic limits also apply. [R3] | One service; cold-start UI; no keep-alive scheme to defeat sleep; bounded requests; monitor billing and usage. Do not add payment method or permit overage without approval. |
| Render filesystem | Runtime files disappear on restart, spin-down or deploy; free services lack persistent disks and shell/one-off job access. Outbound SMTP ports 25/465/587 blocked. [R3] | Persist data only in Atlas; stream PDFs; run controlled admin tools locally; prefer approved HTTPS email API or mock. |
| Atlas M0 | 512 MB combined data/index space; shared resources and throughput restrictions. Optional backup offerings may cost extra. [R9–R11] | Small synthetic dataset, bounded indexes and pagination, manual encrypted backups, quota monitoring. |
| LLM provider | Free quotas, processing terms, availability and pricing depend on provider/model/account. | Do not choose a paid API by default. Keep AI optional, rate-limited and mockable; no real student data. |

Example Netlify budget: 4 successful production deployments (60 credits) + 2 GB bandwidth (40 credits) + 50,000 requests (10 credits) = 110 credits before any other meters. This is illustrative, not a forecast. Do not assume 20 production releases are available if other usage consumes credits. Render can suspend services or disable builds at limits; with a payment method some overages may be billable. Keep usage below limits and verify spend controls. Atlas Free is not a backup or uptime guarantee.

## 3. Deployment architecture

```mermaid
flowchart TD
    U[Browser: Super Admin / School Admin / Teacher] -->|HTTPS| N[Netlify: React + Vite SPA]
    N -->|Proposed same-origin /api proxy over HTTPS| R[Render: Node.js + Express REST API]
    R -->|Mongoose / TLS / restricted DB credentials| M[(MongoDB Atlas M0)]
    R -->|Minimized academic indicators only| A[Optional approved LLM API]
    R --> P[PDFKit: generate authorized PDF]
    P --> R
    G[GitHub repository] -->|Frontend release| N
    G -->|Backend release| R
```

- Frontend is a static build; it is not an Express server and never connects directly to Atlas or the LLM.
- Render runs the modular-monolith API; MongoDB persists academic data. The API must validate the user, school, role, assignment and record ownership for every protected operation.
- PDF generation and AI integration remain backend responsibilities. AI failure must not prevent ordinary attendance, marks, results or report generation.
- All public browser requests use HTTPS in the hosted environment. No browser-side API secrets.

Example URLs (placeholders; not reserved or deployed):

| Purpose | Example |
| --- | --- |
| Public application | `https://classwise-demo.netlify.app` |
| Public API host | `https://classwise-api-example.onrender.com` |
| Browser API base (recommended proxy) | `/api` |
| Direct backend readiness | `https://classwise-api-example.onrender.com/api/health` |
| Database | Atlas-generated `mongodb+srv://...` URI, backend only |

Substitute the actual assigned URLs and approved API prefix during setup. Do not hard-code these placeholder hosts into application source.

## 4. Repository and release conventions

Proposed layout, assuming separate `package.json` and `package-lock.json` files under each package:

```text
ClassWise/
  .git/                        # already initialized by owner; do not manipulate
  AGENTS.md                    # mandatory root instructions
  docs/
    PROJECT_OVERVIEW.md
    FRONTEND_DESIGN_SPEC.md
    TECH_STACK.md
    FEATURES.md
    DATABASE_DESIGN.md
    DEPLOYMENT.md
    IMPLEMENTATION_PLAN.md
  README.md
  .gitignore
  netlify.toml                 # proposed deployment configuration
  frontend/
    package.json
    package-lock.json
    .env.example               # sanitized public configuration
    .env                       # private local file, if needed; Git ignored
    public/
    src/
  backend/
    package.json
    package-lock.json
    .env.example               # sanitized backend placeholders
    .env                       # private local secrets; Git ignored
    src/
    tests/
```

Use the existing package manager and lockfile arrangement if already established. If root npm workspaces are used instead, change both build configurations consistently so root lockfile and shared packages are available. Do not create a duplicate lockfile or install frontend packages into the backend. Optional `render.yaml` may be introduced only after settings are agreed; manual dashboard configuration is sufficient initially.

Use a common patched Node.js 24 LTS version if compatible with the approved stack, pinned consistently in local, CI, Netlify and Render configuration; verify actual manifests and runtime compatibility first. `npm ci` requires a committed, matching lockfile. Use `npm run build` for frontend production output, `npm start` for backend production startup, not Vite dev or nodemon servers in hosting. Scripts are proposed conventions, not claims they already exist.

### 4.1 Owner-controlled Git and release authorization — mandatory

- **Codex must not execute any Git command without the project owner's explicit permission**, including read-only commands such as `git status`, `git diff`, `git log`, `git branch`, `git check-ignore`, `git ls-files` and revision lookup. A permission for one read-only command does not authorize other commands or any write operations. Do not run `git init` again.
- The owner personally handles all staging, commits, pushes, pulls, branch creation/switching, pull requests, merges, tags and other repository/history/remote writes. Do not bypass this via GitHub CLI, APIs, MCP, GUI, direct `.git/` changes or scripts/tools that execute Git indirectly. Review scripts before running them.
- Codex may prepare source, deployment configuration, tests, sanitized environment examples and documentation within the approved task. It may suggest commands and commit messages as text, and request sanitized owner-run Git verification or an owner-provided release revision; it must not claim repository state has been verified without evidence.
- The recommended workflow is owner-created feature branches, local checks, owner review/commit/PR/merge into `main`, then an explicitly approved release. No live deployment, provider connection, automatic deployment, CI configuration or infrastructure change without explicit approval. Owner-approved provider automation may run after an owner-controlled release; it is not permission for Codex to push, create PRs or trigger deployments.

## 5. Environment separation

| Environment | Frontend | Backend | Data / integration |
| --- | --- | --- | --- |
| Local development | Vite, e.g. `localhost:5173` | Express, e.g. `localhost:5000` | Local MongoDB or isolated Atlas dev DB, fake AI/email |
| Automated tests | Local build/test runner | Isolated test process | Disposable replica-set-compatible test DB when transactions needed; fake AI/email |
| Hosted demo | Netlify Free | Render Free | Atlas `classwise_demo`, fictional records only, optional approved free AI |
| Real school production | Not approved | Not approved | Requires separate infrastructure, privacy and reliability review |

Database names are examples; verify resolved name on startup. `NODE_ENV=production` on hosted demo means production runtime settings, not permission to process actual student data. Use separate DB credentials, JWT keys and isolated records per environment. No real educational records in development, public demo, logs, screenshots, exports shared publicly or free-tier model prompts. Deploy previews must not receive production credentials or connect to the hosted demo API by default; use a mock backend or a separately approved isolated environment. Do not provision extra services merely to make previews work.

## 6. Environment variables and secret handling

The following names extend conventions in TECH_STACK.md and DATABASE_DESIGN.md. Confirm names against actual code. Values are examples, not actual credentials.

### 6.1 Frontend (Netlify build configuration)

| Variable | Example | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Public, relative API prefix when proxy approved |
| `NODE_VERSION` | Selected exact Node 24.x patch | Build runtime; avoid conflicting version files |

Vite exposes variables prefixed `VITE_` in the browser bundle. No database URI, JWT signing key, AI API key or SMTP credential here. API URL is public. Changes to build-time values require a new frontend build/deploy. Do not rely on a local `.env` file being present in the host.

### 6.2 Backend (Render environment settings)

| Variable | Required | Purpose / example |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` for hosted runtime |
| `PORT` | Platform | Use Render-assigned port; do not override unnecessarily |
| `NODE_VERSION` | Recommended | Selected exact compatible Node 24.x patch |
| `MONGODB_URI` | Yes, secret | Atlas-generated TLS URI with scoped DB user and correct database |
| `JWT_SECRET` or approved signing-key variables | Yes, secret | High-entropy key; generated securely, not a sample password |
| `APP_ORIGIN` | Yes | Exact actual Netlify HTTPS origin (no trailing slash) |
| `AI_PROVIDER` | Conditional | Approved provider, `mock` or disabled according to adapter contract |
| `AI_MODEL` | Conditional | Approved model identifier |
| `AI_API_KEY` | Conditional, secret | Free-tier API credential if external AI enabled |
| `LOG_LEVEL` | Optional | Proposed `info`; redaction required |
| `APP_ENV` | Proposed | `demo`, `development` or `test`; explicit safety guard for seeds |
| `EMAIL_PROVIDER` | Optional | `disabled` (default), `mock`, or `smtp`; hosted deployment should use the approved Gmail API adapter rather than local Gmail SMTP |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Conditional, secret | Required only for local `EMAIL_PROVIDER=smtp`; credentials stay backend-only |
| `EMAIL_FROM_NAME`, `EMAIL_FROM_ADDRESS` | Conditional | Sender identity required for SMTP |
| `SMTP_TIMEOUT_MS` | Optional | Bounded SMTP connection/greeting/socket timeout (default 10 seconds) |

Any refresh-token secret, issuer/audience, expiry, CSRF or recovery settings depend on approved authentication lifecycle. Do not invent these as confirmed. Use `APP_ORIGIN` for strict browser origin validation, including same-origin proxy mode. Validate required variables at startup; do not echo values in errors. AI may be disabled without crashing otherwise valid core services.

During Phase 1, create or update the root `.gitignore` before installing dependencies or creating local environment files. Preserve existing ignore rules. Maintain separate `frontend/.env.example` and `backend/.env.example` with safe placeholders; prepare these examples, `.gitignore`, manifests and lockfiles for the owner to commit. Never overwrite an existing private `.env` without explicit permission. Ignore real `.env`, `.env.*` (except `.env.example`), dependency directories, build outputs, private key files, dumps, generated report-card PDFs and temporary logs. Scope generated-artifact rules so legitimate source assets and test fixtures remain trackable. Never ignore required lockfiles.

Inspect ignore patterns with non-Git file tools and ask the owner to verify actual ignore/tracking/staging status manually before commits. `.gitignore` does not remove previously tracked secrets. Do not execute Git verification commands yourself without explicit permission. Never paste secrets into AI prompts, Git issues, README, deployment screenshots or client code. Store secrets in host dashboard or approved local secret storage. If leaked, revoke/rotate immediately, audit access and invalidate affected sessions; deleting the file alone is insufficient.

## 7. MongoDB Atlas setup

The following is an owner-authorized setup procedure, not an instruction to provision immediately. The owner controls account access, billing and credentials. Phase 1 may configure the connection locally; a hosted demo cluster and any cloud writes require explicit approval.

1. Sign in to the owner's Atlas account and create a project dedicated to Classwise, using MFA. Verify M0 availability and pricing in the chosen region; select a region close to the actual Render backend, subject to free availability.
2. Provision only the Free M0 cluster. Do not create a temporary ephemeral cluster for persistent demo data or enable paid backup/add-ons.
3. Create a restricted application database user with read/write privileges limited to `classwise_demo` (or approved DB name), not Atlas organization/admin credentials. Use separate local/test users and databases.
4. In Render, identify the actual service outbound IP ranges. Add those CIDRs to the Atlas project's IP access list. For local development, add the current authorized IP only and remove temporary entries afterward. Render ranges can be shared by other services; database authentication remains mandatory. Check the ranges after region/service changes. Never default to `0.0.0.0/0` or weaken TLS to solve connectivity. If a secure free connection cannot be established, stop and report the blocker.
5. Get the Atlas Drivers URI and replace placeholders securely (URL-encode credential special characters where needed). Include the intended database name or configure it explicitly in the driver. Set `MONGODB_URI` on Render, not Netlify. Do not print the URI.
6. Connect once per backend process using Mongoose with a bounded connection pool and sensible timeout. Fail safely on invalid required configuration; handle runtime outages with a non-sensitive service unavailable response.
7. Implement collections and indexes according to DATABASE_DESIGN.md, in controlled migrations or approved initialization steps. Check duplicate data and index impact before creating unique indexes. Test replica-set transaction support using isolated data.
8. Seed only after explicit authorization, using a locally executed guarded script and temporary authorized Atlas IP/limited DB credentials. Never seed on every server start. Confirm database name, environment and target before writes. Create fictional schools and staff accounts; never publish credentials in docs or build logs.

Monitor storage including indexes, connections, query throughput and cluster state. Use bounded pagination and indexes; avoid raw images, PDF binaries and unrestricted logs in MongoDB. Manual backup/restore procedures appear in section 13.

## 8. Backend deployment on Render

### 8.1 Initial settings

After explicit deployment and repository-connection approval, create a **Web Service**, not a Static Site, using the owner-approved GitHub repository. The owner performs Git/GitHub operations and authorizes provider access. Select the Native Node runtime and Free instance type. Proposed dashboard values for separate packages:

| Setting | Value |
| --- | --- |
| Name | `classwise-api` (subject to availability) |
| Branch | `main` or actual approved release branch |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm ci` (add actual required build step only if repository needs one) |
| Start Command | `npm start` |
| Instance Type | Free |
| Health Check Path | `/api/health` (proposed; implement and test first) |
| Region | Near chosen Atlas region, if available |
| Auto-deploy | Off initially; enable only with explicit owner approval and successful CI checks |

Build-time dependencies must be available if build scripts require them. Use compatible install settings and do not silently substitute `npm install` for a failed lockfile install. For a plain JavaScript API there may be no separate transpilation step.

### 8.2 Server startup and health

- Listen on `0.0.0.0` and the injected `process.env.PORT`; local fallback may be 5000. No hard-coded production port. Render handles public HTTPS termination.
- Configure env, connect database and initialize required safe dependencies before declaring readiness. Do not mark unhealthy database as ready. Proposed `GET /api/health` returns a small JSON result with HTTP 200 when ready and 503 if critical dependencies unavailable; do not expose database host, secrets, stack traces or counts. Keep public health checks lightweight with bounded DB checks; do not call AI or send mail from them.
- Use appropriate reverse-proxy trust configuration, verified against Render/Netlify forwarding behavior. Do not blindly trust arbitrary client-supplied forwarded IPs or set unrestricted `trust proxy`. Apply rate limits safely behind proxies.
- Gracefully handle termination (stop new requests, allow bounded in-flight work, close DB connections). Avoid any permanent background worker dependency in free service. Do not depend on in-memory sessions or a local disk surviving restarts.
- Set validated environment variables and deploy. Review logs, check direct health endpoint and verify the database connection against the intended environment. Do not report success based only on a green build.

### 8.3 Cold starts and unavailable service

Free services can sleep and take around a minute to resume. UI should show a meaningful loading/waking state, timeout safely, and provide retry. Retry only safe reads or idempotent operations automatically; after uncertain mutation result, re-fetch state before resubmitting. No fake success messages. Before a planned demo, manually open the direct health endpoint and wait for successful readiness; do not automate pings to evade free-tier restrictions. Free instances may restart unexpectedly; persisted academic state must survive.

## 9. Frontend deployment on Netlify

After explicit owner approval, create a Netlify project from the same owner-approved GitHub repository. Select the free plan, review its credit budget and ensure no paid features are enabled. Keep automatic production deploys and deploy previews disabled or otherwise explicitly controlled until the owner approves their behavior; do not assume a push or PR authorizes a deployment.

| Setting | Proposed value |
| --- | --- |
| Production branch | `main` or approved release branch |
| Base directory | `frontend` |
| Build command | `npm run build` |
| Publish directory | `dist` (relative to base, equivalent to repository `frontend/dist`) |
| Build runtime | Same selected Node 24.x patch |
| Build variable | `VITE_API_BASE_URL=/api` for proposed proxy |

Netlify installs dependencies as part of its build pipeline; commit the correct npm lockfile and confirm clean build output. Do not publish source directory or `public` instead of Vite's production output. No extra Netlify Functions are needed for the static SPA. Verify package/base directory and configuration precedence in Netlify build logs.

### 9.1 SPA routing and proposed API proxy

A React Router SPA needs a fallback so direct navigation and refresh of protected nested routes still load the app. The API rewrite must come before the SPA rewrite. Example root `netlify.toml` for separate packages (replace placeholder hostname and verify route contract):

```toml
[build]
  base = "frontend"
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/api/*"
  to = "https://classwise-api-example.onrender.com/api/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

If using `frontend/public/_redirects` instead, Vite should copy it to `dist/_redirects`; use equivalent ordered rules and avoid conflicting duplicate definitions. Do not combine inconsistent dashboard and file settings. Check that `/api/health` returns API JSON, not `index.html`, and that unknown API routes return API errors. Use a single API prefix; avoid `/api/api/...`. For local development, use Vite's dev proxy to the local Express server with the same prefix, or approved explicit local origins.

The proxy is a **proposed default, not an already tested integration**. Netlify documents a 26-second external rewrite timeout and potential response caching (R5). Render cold start can exceed this; first proxied calls may fail. Test cookie forwarding, request bodies, response headers, errors and PDF downloads through the deployed proxy before relying on it. Keep authenticated responses and private PDFs `Cache-Control: private, no-store` (and verify CDN behavior); never rely on caching private academic responses. Do not use a proxy for tasks that cannot reliably finish within its timeout. Bound AI call duration or use an explicitly approved durable asynchronous workflow; do not introduce paid queue infrastructure or in-memory background jobs as an invisible workaround.

## 10. Authentication, browser networking and security

The free provider subdomains (`netlify.app`, `onrender.com`) are distinct sites. Direct cross-site cookie sessions may fail because of third-party cookie restrictions even with correct CORS. Same-origin browser requests to Netlify `/api` routed to Render are preferred for the proposed HttpOnly JWT cookie design, **subject to end-to-end verification**.

### 10.1 Proposed browser session deployment contract

- Preserve the TECH_STACK.md security direction: short-lived signed JWT, HttpOnly cookies, Secure on HTTPS, least privilege. Final expiration, refresh/revocation, activation and recovery lifecycle are still open and must be approved before authentication implementation.
- With a verified proxy, omit cookie `Domain` so cookies are host-only to the browser-visible Netlify origin; select `Path`, SameSite (proposed Lax where compatible), expiration and clearing behavior consistently. Do not set a cookie Domain for `onrender.com` in a Netlify response. Cookie names/prefixes must comply with browser requirements. Validate login, protected read, mutation, refresh (if implemented) and logout in real browsers.
- Use CSRF protections for state-changing operations, including relevant auth endpoints, with strict allowed Origin verification and an approved CSRF-token strategy. Do not treat SameSite alone as sufficient. Deny unexpected origins; handle legitimate non-browser requests through explicit policy. Do not trust incoming proxy headers as proof of identity or authorization.
- The Render hostname remains publicly reachable. Every protected route must independently verify token/session, role, current account and school status, assignment and tenant ownership. CORS, proxy rules and obscured URLs are not authorization. Do not infer permissions from UI routes.
- For direct API calls only if specifically approved: set explicit allowlisted frontend origin(s), credentialed CORS if using cookies, proper preflight headers, and browser credential options. Never pair wildcard origin with credentialed requests. Cross-site cookies require `SameSite=None; Secure` but may still be blocked; do not use this as an untested fallback. Do not store JWTs in localStorage/sessionStorage simply to avoid CORS.
- If the same-origin proxy cannot reliably forward cookies, PDF responses or timely requests, report the blocker and seek approval for a secure alternative (e.g. shared registrable custom domain, or explicitly reviewed token/session architecture). Do not silently buy a domain or weaken authentication.

### 10.2 General security controls

Use validated env, strong secrets, TLS, Helmet configured for actual assets, rate limits, request-size constraints, safe CORS/origin handling, server-side validation and centralized sanitized errors. Treat Netlify static build as public; source code cannot contain secrets. Limit GitHub/provider permissions and use MFA. Never use predictable default admin passwords, allow unauthenticated seeding or reveal academic exports via public links. Log request IDs, route/status and timing without tokens, passwords, raw marks or report content. Restrict demo-request data collection and protect it from abuse; demo contact submission must not auto-create a school or grant access.

## 11. AI, report cards and optional email

### 11.1 AI integration

Select provider/model and review current free quota, privacy terms and regions before enabling. For the hosted synthetic demo, send only necessary aggregate academic indicators; no real student identifiers, contact details or full records. Store key solely on Render. Mock/disable AI if no approved free service is available; never present mock output as live AI. Bound timeouts, request size, rate, output size and retries; fail gracefully on quota exhaustion, timeout or invalid output. Core calculations remain deterministic, teacher/admin review required. Local Ollama is an optional local demonstration method, not assumed available on Render Free or exposed publicly. No paid AI fallback.

### 11.2 PDF reports

PDFKit runs inside the authorized backend request. Render's filesystem is ephemeral: generate and stream PDFs on demand from immutable issued snapshots according to DATABASE_DESIGN.md, with licensed fonts bundled as deployment assets. Use correct `Content-Type: application/pdf`, safe `Content-Disposition`, and `Cache-Control: private, no-store`. Verify auth and school/assignment scope at download. Do not store reports under Netlify's public directory, public URL, or ephemeral Render disk as a permanent source. If exact binary retention is required later, agree a durable storage service and privacy policy first. Verify PDF streaming through the proxy within timeout with synthetic data.

### 11.3 Email and recovery

Nodemailer is free, but Render Free blocks common outbound SMTP ports 25, 465 and 587 (R3). Do not assume ordinary SMTP delivery works. If email becomes necessary, select an approved free HTTPS transactional email API, verify sender and quotas, store credentials on backend, and handle delivery failures without exposing recovery tokens. Until then, use a mock/local mail sink and clearly mark unavailable hosted recovery/invitation features. Do not bypass password security or claim email delivery is configured. Confirm secure initial staff account provisioning and recovery before real usage.

## 12. Release process and CI/CD

1. Read root `AGENTS.md` and all seven specifications in `docs/`, including `IMPLEMENTATION_PLAN.md`. Review source, manifests, lockfiles and env examples using ordinary file tools. Resolve conflicts according to newest user-confirmed requirements; do not silently alter scope. Confirm the Phase 12 gate and owner approval before live deployment.
2. Run local clean installations, lint, unit/integration tests and frontend production build. Test cross-tenant access, academic calculations and failure cases with isolated fictional data. Use a replica-set-compatible test database for transactions.
3. The owner creates feature branches, reviews and stages changes, commits, pushes, creates PRs and merges tested changes into the approved release branch. Codex may propose lightweight CI (GitHub Actions optional, within plan limits) and branch protection/checks; the owner approves configuration and performs repository operations. Do not expose live demo secrets in untrusted PR jobs. Mock AI/email, isolate DB tests. CI must fail on broken checks.
4. Provision Atlas and scoped credentials first, then configure Render networking/environment. Deploy backend and confirm readiness. Run controlled schema/index migration and approved synthetic seed separately; do not rely on Render Free shell or one-off jobs.
5. Configure actual Render URL in Netlify API proxy, actual Netlify origin on Render, frontend build variables and routing. Deploy frontend and validate integration. Keep changes backward-compatible during rollout; release API changes before frontend dependencies where possible.
6. Record owner-provided verified commit SHA(s), date, settings, version, smoke-test outcome and known limitations in a release note without secrets. Do not run Git commands to obtain release identifiers without explicit permission. Use owner-approved manual deployment initially; enable automatic deployment only after successful checks and separate approval to control credits. Avoid deploying on every experimental commit. Do not create separate paid staging instances by default.

## 13. Backup, restore and operational maintenance

- MongoDB Atlas is the system of record. For synthetic demo data, keep an idempotent seed script and a separate manually generated encrypted backup before risky migrations or important demonstrations. No automatic paid backup feature. Atlas Free may offer optional backup subscriptions; check terms rather than assuming included backups.
- Use supported MongoDB Database Tools (`mongodump` / `mongorestore`) from an authorized machine, compatible with cluster version, restricted credentials and temporarily allowed IP. Supply credentials through secure mechanisms, not copied into shell history or logs. Store encrypted archives outside Git and outside public hosting, with restricted access. Do not expose dumps to coding agents.
- Quiesce demo writes during backup if consistency requires it; test restoration to a separate isolated database with verified target. Validate counts, referential relationships, indexes and tenant boundaries after restore. Never run `--drop` against live data or overwrite the only backup. Remove temporary network access and credentials when finished.
- Proposed demo backup cadence: before major releases/schema migrations and before assessment; final retention and real-school recovery objectives are not defined. Never claim regulatory compliance or guaranteed recovery.
- Review Netlify credits, Render hours/bandwidth/build minutes, Atlas storage and AI quotas before demos and releases. Inspect errors, connection failures and latency using host dashboards; no extra paid monitoring required. Set usage/spend limits where available, avoid card-based overages, and stop rather than incur unapproved costs.

## 14. Verification and deployment acceptance checklist

### Infrastructure and configuration

- [ ] Owner has approved the release, provider connections and cloud changes; required Git tracking/ignore checks have been performed by the owner or verified through explicitly permitted read-only checks.
- [ ] Netlify site and Render web service use confirmed free tiers, correct repo, branch, package root and Node version.
- [ ] Atlas M0 cluster, correct isolated DB name, scoped user, restricted network entries and TLS verified.
- [ ] Required env variables validated; actual secrets absent from source, browser bundle, logs and build output.
- [ ] Render readiness returns real JSON and correct status; API starts after valid configuration and DB connection.
- [ ] Netlify production build works; landing, login and nested route refresh work; API rewrite returns JSON, not HTML.
- [ ] Actual origin/proxy/cookie behavior verified in supported desktop and mobile browsers, including restrictive cookie settings.

### Functional smoke tests with synthetic data

- [ ] Public landing and request-demo form load and submit correctly; no fake success on network failure.
- [ ] Login and logout work for Super Admin, School Admin and Teacher; student login/portal is not deployed.
- [ ] Super Admin can manage fictional schools and school administrators; no routine access to individual academic records.
- [ ] School Admin can manage authorized school records, staff, classes, exams and basic students.
- [ ] Teacher can view assigned students, enter authorized subject marks, mark attendance and generate permitted report cards.
- [ ] Two-school tests reject direct-ID, search, bulk, export and cross-tenant access; unauthorized user/role changes rejected server-side.
- [ ] Official grades/percentages calculated deterministically; PDF opens and contains expected authorized data.
- [ ] AI optional mode/failure works; output human-reviewed, no real data or keys exposed.
- [ ] Authenticated responses/PDFs not cached/shared by CDN; session cookie and CSRF behavior verified.
- [ ] Data persists through backend restart/redeploy; no duplicate automatic seeds.

### Resilience and cost

- [ ] Test actual cold start from idle, proxy timeout, clear retry/wake messaging and safe mutation recovery.
- [ ] Test network/API/DB/AI failure, loading/empty/error states, 401/403 and API 404.
- [ ] Verify usage dashboards and cost controls; no paid upgrade, add-on or unapproved domain.
- [ ] Backup/restore tested to isolated DB if backup required; release rollback procedure recorded.

A checked item must reflect an actual observed test or setting, not a design claim. No deployment is considered complete until the integration and authorization tests pass.

## 15. Troubleshooting runbook

| Symptom | Check / response |
| --- | --- |
| Netlify 404 when refreshing a dashboard route | SPA fallback, build output `dist`, rule order, base/publish configuration |
| API returns HTML instead of JSON | `/api/*` rewrite before SPA fallback; actual Render URL and prefix; cold-start platform response |
| Render deploy fails | Root directory, lockfile, Node version, build/start scripts, environment validation and logs |
| Render reports no open port | Bind to `0.0.0.0` and Render `PORT`; verify process stays alive |
| Atlas connection timeout | Actual outbound CIDRs in access list, TLS, DNS, cluster state, scoped user and correct encoded URI; never open all IPs by default |
| Login works locally but fails hosted | Cookie forwarding/host/path/secure flags, CSRF, exact origin, proxy timeout; inspect network without logging tokens |
| API proxy timeout / 502 / 504 | Test direct readiness, cold start, bounded request duration; don't blindly repeat writes |
| PDF fails or returns HTML | Verify authorization, snapshot, font assets, response content type, API route and proxy time budget |
| AI unavailable | Check enabled mode, key, model, quota, timeout and output validation; use clear disabled/mock state; core app unaffected |
| Email not sent | Free Render SMTP restriction; approved HTTPS adapter or mock; confirm sender/quota |
| Data missing after restart | Verify DB name and persistent Atlas writes; never depend on local files or startup seed |
| Quota exhausted | Stop unnecessary deploys/traffic, inspect usage, wait for documented reset or obtain explicit approval for alternative; no automatic paid upgrade |

## 16. Rollback and incident response

Maintain compatible API/database changes and avoid destructive migrations. Before schema changes, take the approved backup and test migration against isolated data. If a frontend release breaks, propose redeploying a known-good commit or using Netlify deploy rollback where available; if the backend breaks, propose Render rollback or redeploying a known-good commit (free rollback history is limited). Obtain explicit owner authorization before executing any rollback or changing hosted state. The owner handles any Git/GitHub operations needed for rollback. Verify frontend/API compatibility and health afterward. Code rollback does not undo MongoDB writes or migrations; use reviewed forward fixes or explicit restore procedures, never automatically restore live data. If credentials leak or cross-school access is suspected, restrict access, rotate credentials/invalidate sessions, preserve sanitized audit evidence, assess affected scope and notify owner; suspend demo if necessary. Do not claim production incident readiness without review.

## 17. Decisions and implementation handoff for Codex

| Item | Status |
| --- | --- |
| Frontend Netlify; backend Render | User confirmed |
| Atlas M0 for cloud database; free-cost target | Established project direction |
| Separate packages, `main`, Node 24 patched runtime, proxy and health endpoint | Proposed defaults; validate against actual repository |
| Exact service names, URLs, region, provider accounts and repository | Unknown until owner provisions/authorizes |
| JWT/cookie, session renewal/revocation, recovery, CSRF details | Still open; must approve and verify |
| AI provider/model and email delivery provider | Not finalized; optional/mock until approved |
| Real-school hosting, retention, backups/SLA, custom domain | Outside current synthetic demo scope |

Instructions:

1. Read root `AGENTS.md` and all seven documents in `docs/`. Follow `FEATURES.md` for the three active roles and staff-managed student records; do not implement student login or the independent Student Portal. Preserve school data isolation and approved Figma styling; required pages without dedicated Figma frames must reuse the existing design system.
2. Inspect ordinary repository files and report structure, scripts, lockfiles, configuration and conflicts before changing files. The folder and Git repository already exist. Do not run Git commands without explicit permission; all Git/GitHub writes remain owner-only. Do not initialize or deploy solely because this document exists. Confirm owner approval for accounts, GitHub connections, public exposure and infrastructure writes.
3. Use free Netlify, Render and Atlas resources only. No paid plans, new cloud infrastructure, service subscriptions, paid API keys or domain purchases without explicit authorization. If free-tier integration is blocked, report it and propose options, rather than changing architecture silently.
4. Keep actual secrets out of repo/AI context. Use placeholder examples. Never expose MongoDB/LLM credentials to frontend or provide default live passwords.
5. Implement the smallest deployment-compatible configuration after approval. Verify runtime and dependency compatibility. Make auth/proxy transport a tested gate, not a shortcut. Use secure defaults, explicit errors, no cross-tenant access and no real student data.
6. Record actual commands run, deployed URLs/commit IDs only when verified, tests passed/failed, changes, unresolved choices and costs. Do not claim successful deployment, login, AI, email or PDF generation without evidence.
7. Update documentation and verified progress in `docs/IMPLEMENTATION_PLAN.md` when an approved setting or task changes. Work only on the authorized phase and stop for owner approval before the next. Final hosted deployment is Phase 12; earlier provisioning requires separate explicit approval. If deployment is not authorized or a service/credential is unavailable, report the blocker and deliver locally verified work without marking deployment complete.
8. This revision synchronizes deployment documentation with the existing project decisions; it creates no application source, live configuration or cloud resources.

## 17.1 B10.1 private Gemini configuration

Do not configure Gemini until owner-authorized B10.2. In Render's server-only environment settings set `AI_PROVIDER=gemini`, `AI_MODEL=gemini-3.8-flash`, and a private `AI_API_KEY`; retain bounded `AI_TIMEOUT_MS`, `AI_MAX_OUTPUT_CHARS`, `AI_MAX_OUTPUT_TOKENS`, and `AI_GENERATION_LIMIT_PER_MINUTE`. Never set an AI key in Netlify or any `VITE_*` value. `ACADEMIC_POLICY_JSON` and `AI_INSIGHT_POLICY_JSON` are optional validated server-only overrides; their approved B10.1 defaults apply when omitted. Before enabling: review current Gemini free-tier and data-use terms, use synthetic allowlisted indicators only, set a low request limit, and verify provider errors fail without disrupting core academic routes.

Email delivery supports disabled/mock modes and a Nodemailer SMTP adapter for local development. SMTP uses `APP_ORIGIN` to generate HTTPS activation/recovery links and must not expose, log or audit raw tokens. SMTP connectivity and actual message delivery remain unverified until the owner runs the safe procedures in `backend/README.md`; the latter requires separate authorization because it sends an email. Before Render deployment, replace the SMTP transport with the planned provider-independent Gmail API adapter and verify hosted delivery, expiry, revocation and reissue in an owner-authorized isolated environment.

## 18. Official references

Provider references and limits are retained from the original specification (which records a check on 2026-12-04). This synchronization does not independently reverify pricing, limits or provider behavior. Check current official documentation, account-specific plan and region before creating resources.

- **R1** Netlify credit-based pricing: https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
- **R2** Netlify credit meters: https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/
- **R3** Render Free services and constraints: https://render.com/docs/free
- **R4** Render web services / health checks: https://render.com/docs/web-services ; https://render.com/docs/health-checks
- **R5** Netlify rewrites and proxies: https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/
- **R6** Netlify SPA routing: https://docs.netlify.com/build/configure-builds/javascript-spas/
- **R7** Netlify Vite and build configuration: https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/ ; https://docs.netlify.com/build/configure-builds/overview/
- **R8** Render outbound IP addresses: https://render.com/docs/outbound-ip-addresses
- **R9** Atlas Free cluster limits: https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/
- **R10** Atlas IP access list: https://www.mongodb.com/docs/atlas/security/add-ip-address-to-list/
- **R11** Atlas Free cluster backup offerings: https://www.mongodb.com/docs/atlas/backup/cloud-backup/free-cluster-backup/
- **R12** Render Node versions and monorepos: https://render.com/docs/node-version ; https://render.com/docs/monorepo-support
- **R13** Netlify build dependency configuration: https://docs.netlify.com/build/configure-builds/manage-dependencies/

**End state:** Netlify hosts the Classwise SPA, Render hosts the authorized Express API and MongoDB Atlas stores persistent academic records. The goal is a secure, demonstrable three-role MVP at zero additional service cost within verified free-tier limits, not an unapproved production launch.
