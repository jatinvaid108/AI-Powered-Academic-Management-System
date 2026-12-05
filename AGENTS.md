# AGENTS.md — Classwise

## 1. Purpose and repository structure

You are working on **Classwise**, an AI-powered, multi-tenant academic management SaaS for small and rural educational institutions. Build a simple, secure, maintainable and affordable MVP. This file governs how coding agents work throughout the repository; it does not authorize implementation of every feature at once.

Expected repository layout:

```text
ClassWise/
├── AGENTS.md
├── .gitignore                  # shared repository ignore rules
├── docs/
│   ├── PROJECT_OVERVIEW.md
│   ├── FRONTEND_DESIGN_SPEC.md
│   ├── TECH_STACK.md
│   ├── FEATURES.md
│   ├── DATABASE_DESIGN.md
│   ├── DEPLOYMENT.md
│   └── IMPLEMENTATION_PLAN.md  # development roadmap
├── frontend/                   # React application
│   └── .env.example            # public configuration placeholders
└── backend/                    # Node.js / Express application
    └── .env.example            # server configuration placeholders
```

Paths below are relative to the `ClassWise/` repository root. Inspect the actual repository before creating directories, installing dependencies or moving existing files.

## 2. Required project documentation

Read the relevant specifications in `ClassWise/docs/` before planning or editing code. On the first substantial task, understand all six existing specifications; on later tasks, reread the sections affected by the change.

| File | Authority |
| --- | --- |
| [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) | Product vision, goals and high-level scope |
| [docs/FEATURES.md](docs/FEATURES.md) | Current functionality, workflows, permissions and acceptance criteria |
| [docs/TECH_STACK.md](docs/TECH_STACK.md) | Technical choices, architecture and dependency policy |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | Collections, fields, relationships, indexes and data integrity |
| [docs/FRONTEND_DESIGN_SPEC.md](docs/FRONTEND_DESIGN_SPEC.md) | Existing Figma designs, visual tokens, patterns and UI acceptance criteria |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Hosting, environments, secrets, release checks and cost constraints |
| [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) | Development order and progress |

- Follow the latest explicit project-owner instruction, then the relevant current specification. Respect required, proposed, open and deferred decision labels.
- **Known conflict:** earlier overview and stack documents mention four roles. `FEATURES.md` establishes the current three-role MVP; follow it, together with the database and deployment specifications. Earlier references to documents as “planned” are outdated when those files exist.
- Never silently resolve material contradictions or invent business rules. Record assumptions, use reversible documented defaults where appropriate, and ask for approval before consequential decisions. Continue unrelated work when a decision blocks only one feature.
- If a required file is missing, say which one and do not pretend to have read it. If the implementation plan does not yet exist, work only on the explicitly requested task and its necessary prerequisites.

## 3. MVP scope and role boundaries

- **Super Admin:** register/manage schools, provision School Admin accounts, manage school status and view platform-level usage. Do not grant routine access to individual academic records.
- **School Admin:** manage own school's sessions, classes, sections, subjects, teacher accounts and assignments, basic student records/enrollments, exams, attendance, marks, reports and insights.
- **Teacher:** work only with assigned classes and subjects; view authorized student records, mark attendance, enter permitted marks, review academic insights and generate authorized report cards.
- The School Admin creates classes and registers students by the current proposed permission model. Teachers do not create classes, enroll students or provision accounts unless the owner explicitly approves that change. Class-teacher and subject-teacher responsibilities are assignment permissions, not new login roles.
- Student records are required; **student accounts, login and self-service portal are deferred**. Do not implement public signup, parent portals, fees, payroll, transport, timetables or other out-of-scope ERP modules. Controlled staff account provisioning and activation/recovery must follow the approved workflow; flag unresolved lifecycle decisions.
- Follow the authorized draft/official report-card distinction in `FEATURES.md`. Do not grant unrestricted report issuance to subject teachers.

## 4. Frontend and Figma — mandatory design direction

The project owner has already provided frontend design references and a detailed design handoff. Use `docs/FRONTEND_DESIGN_SPEC.md` and the [original Classwise Figma file](https://www.figma.com/design/8oqVSgBUHh4ui16dwXXRHJ) as the visual source of truth. Inspect relevant actual Figma frames via authorized access when available; the specification contains measured references for implementation when direct access is unavailable.

- **Pages with existing Figma designs:** reproduce the approved layouts faithfully, including the landing page, request demo and confirmation, login, School Admin workspace, and any other supplied approved screens. Preserve branding, color palette, typography, component dimensions, spacing, borders, radius and visual hierarchy. Do not redesign them or substitute presentation mockups/AI-generated illustrations.
- **Required pages without a dedicated Figma design:** build them by extending the same design system, theme and reusable UI patterns. Do not wait for a new Figma frame for every required screen. Derive public pages from the public layout, auth pages from the auth shell, and Super Admin/School Admin/Teacher pages from the existing dashboard shell and components. Adapt content and navigation to role permissions, not a different visual identity.
- Extract shared tokens into CSS custom properties and reuse components for buttons, inputs, cards, tables, badges/statuses, navigation, dialogs, empty states and charts. Follow the styling approach in `TECH_STACK.md`; avoid imposing an unrelated component-library theme.
- The existing visual identity uses warm ivory canvas, restrained blue accents, subtle borders, white surfaces, Inter and Plus Jakarta Sans. Read exact values in the design specification rather than guessing them.
- Implement responsive layouts, accessible keyboard navigation, focus states, semantic labels and appropriate loading, empty, validation, error and success states. Preserve verified mobile designs; adapt incomplete or missing mobile designs consistently. Never ship draft placeholders as completed features.
- Use real interactive components and authorized API integration. Do not render entire page screenshots as the UI, treat sample school data as real, create dead navigation or fabricate successful operations. Design controls alone do not authorize new product features.
- Document meaningful adaptations or deviations from the supplied design. If a decision changes the product's branding, scope or workflow, obtain approval first.

## 5. Architecture, stack and budget

- Use the established MERN foundation: JavaScript, React, Node.js, Express REST APIs, MongoDB Atlas and Mongoose. Follow `TECH_STACK.md` for proposed supporting libraries, compatible versions and tooling.
- Prefer a modular monolith, reusable React components, feature-oriented modules and clear separation of routing, validation, authorization, business logic and data access. Avoid unnecessary abstractions, duplicate libraries and microservices.
- Use npm and preserve the applicable lockfiles for the owner to commit. Inspect existing package scripts and conventions before adding or replacing dependencies. Do not switch languages, frameworks or database engines without approval.
- Deployment targets are **Netlify frontend, Render backend, MongoDB Atlas M0 database**. Follow `DEPLOYMENT.md`; validate proposed proxy/session settings instead of assuming they work.
- Target ₹0 additional service fees for the college demonstration within free-tier limits. Prefer free/open-source libraries and approved free-tier services. Do not enable paid APIs, subscriptions, automatic upgrades, custom-domain purchases or billable resources without explicit approval.

## 6. Backend, database and academic integrity

- Enforce authentication, role, school ownership and teacher assignment authorization on the server for every protected operation. UI guards are not security boundaries.
- Derive tenant identity from the authenticated, verified account/context; never trust a client-supplied `schoolId` or role as authorization. Scope reads, writes, joins, aggregates, exports and PDF generation to the authorized tenant and assignments. Validate all referenced records belong to that tenant.
- Follow the collection structure, compound indexes and uniqueness rules in `DATABASE_DESIGN.md`. Prevent duplicate attendance, marks and enrollments; preserve academic history, audit trails and issued report-card snapshots. Avoid destructive migrations or deleting live records without approval.
- Validate all inputs on the backend, including IDs, dates, marks, attendance states and ownership. Calculate totals, percentages and other official academic results deterministically. Do not invent grading boundaries, absence rules or other unresolved academic policies.
- Generate report cards with PDFKit on the backend, using authorized stored data and approved remarks. Stream/download PDFs as appropriate; do not rely on Render's ephemeral filesystem for persistence.

## 7. Security, privacy and AI

- Use the documented JWT/bcrypt authentication foundation; follow approved session, cookie, CSRF, CORS and account-lifecycle policies. Deny unauthorized access by default, including deactivated schools/accounts.
- Keep database URIs, JWT secrets, AI credentials and other secrets server-side in environment variables. Never commit any `.env` or `.env.*` file (including `.env.example`), log secrets or expose them in frontend `VITE_*` variables. Preserve local environment files and maintain sanitized examples as local references; document the variable contract in deployment docs.
- Use synthetic school and student records for seeds, tests, screenshots and demonstrations. Do not send real student records, personal identifiers or private data to external AI services.
- Compute academic indicators in code first. The optional LLM adapter may explain those indicators and draft academic remarks; its output is untrusted and must be validated and reviewed by authorized staff. AI must not calculate official marks, assign grades or autonomously make academic decisions.
- Keep the LLM provider replaceable, keys backend-only and usage bounded. Handle disabled AI, failures and quota exhaustion gracefully without breaking attendance, results or report cards. Do not select a paid provider without approval.

### 7.1 Environment variables and Git hygiene — mandatory setup

- During Phase 1, create or update the root `.gitignore` **before** installing dependencies or creating local environment files. Inspect and preserve existing ignore rules; one root file is sufficient unless an existing repository convention requires additional rules.
- Ignore all `.env` and `.env.*` files, including `.env.example`; remove every exception that permits environment files to be tracked. At minimum also ignore `node_modules/`, `dist/`, `build/`, `coverage/`, `logs/`, `*.log`, `.netlify/`, private keys (`*.pem`, `*.key`), temporary files, database dumps, generated report-card PDFs and OS metadata (`.DS_Store`, `Thumbs.db`). Scope artifact-specific rules to their output directories where appropriate; do not ignore legitimate source assets or test fixtures indiscriminately.
- Preserve separate local `frontend/.env.example` and `backend/.env.example` files with documented, non-secret placeholders, but do not stage or commit any environment file. Prepare `.gitignore`, `package.json` and applicable `package-lock.json` files for the owner; never stage or commit them yourself. Never ignore lockfiles or commit dependency directories or generated build outputs.
- Use `frontend/.env` and `backend/.env` (or the applicable documented local environment variants) for local configuration. Never overwrite existing environment files without explicit permission. Do not invent working credentials, request secrets in chat, print secret values or include them in logs, screenshots, test fixtures, documentation or Git history.
- Follow `docs/DEPLOYMENT.md` for variable names and requirements. Typical backend settings include `PORT`, `NODE_ENV`, `MONGODB_URI`, authentication signing-key variables such as `JWT_SECRET`, frontend origin configuration and optional AI configuration. Frontend configuration may include `VITE_API_BASE_URL=/api` when the proposed proxy is adopted; all `VITE_*` values are public. Never expose database credentials, signing keys, AI keys or SMTP credentials through the frontend.
- Validate required backend environment variables at startup, fail safely with a clear message naming missing variables (not their values), and validate optional AI settings only when AI is enabled. Keep configuration centralized and avoid hard-coded production URLs or credentials.
- Store production backend secrets in Render environment settings and only public build-time frontend configuration in Netlify settings. Use the documented local Vite and production Netlify API proxy if adopted and tested. Do not provision services or change host settings without explicit authorization.
- Before the owner commits, inspect ignore patterns using ordinary file-reading tools and request owner-run checks that confirm all environment files, including `.env.example`, are ignored and no secrets are tracked or staged. Provide commands such as `git check-ignore frontend/.env frontend/.env.example backend/.env backend/.env.example` and `git ls-files --cached -- frontend/.env frontend/.env.example backend/.env backend/.env.example`; do not run them. `.gitignore` does not untrack previously tracked files; provide owner-run `git rm --cached -- <path>` guidance for each tracked environment file. Never print secret content. If credentials were exposed, report it immediately and coordinate revocation/rotation and safe remediation with the owner. Do not silently rewrite Git history.

## 8. Development workflow and coding standards

1. Inspect the repository, applicable instructions, specifications, existing implementation and tests. Preserve unrelated user changes.
2. Identify the requested feature/phase, dependencies, relevant acceptance criteria and any unresolved requirements. Plan a small, testable change.
3. Establish backend foundations and authorization first. Implement functional modules as vertical slices: data model → validated API → API tests → Figma-consistent frontend → integration tests. Follow `docs/IMPLEMENTATION_PLAN.md`. Work on the requested phase only; stop for owner approval before the next phase.
4. Keep code readable, modular and beginner-maintainable; use descriptive names and consistent formatting. Reuse existing logic instead of duplicating it; comment non-obvious reasoning. Avoid speculative features and large unrelated refactors.
5. Use consistent API error handling, meaningful HTTP statuses and safe messages. Implement appropriate UI loading, empty and failure states. Never report mock success as a real completed workflow.
6. Test the feature and its security boundaries, then update relevant documentation and implementation-plan checkboxes only for work actually completed and verified.

Do not provision services, deploy or change production data unless explicitly authorized. Follow the stricter owner-controlled Git policy below; all Git/GitHub write operations are owner-only. Do not bypass failing tests or remove safeguards just to make a build pass.

### 8.1 Owner-controlled Git workflow — mandatory

- The owner has already created `ClassWise/` and run `git init`. Do not initialize Git again.
- **Do not execute any Git command without explicit permission from the project owner**, including read-only `git status`, `git diff`, `git log`, `git branch`, `git check-ignore` and `git ls-files`. This includes indirect Git execution via scripts, aliases, tools or automation. Inspect source using ordinary file tools; review scripts before running them.
- **All staging, commits, pushes, branch creation/switching, PR creation/merging and other repository/history/remote write operations are performed personally by the owner.** Permission for a specific read-only command never authorizes another Git command or a write operation. Do not use GitHub CLI, APIs, MCP, GUI or `.git/` manipulation to bypass the rule.
- You may create/edit `.gitignore`, code, tests, sanitized environment examples and documentation as part of the requested task. Verify ignore patterns without Git, then request owner-run checks when actual Git state matters. Do not claim private files are untracked without verification.
- Provide a summary of file changes, actual non-Git test results, outstanding owner actions and an optional suggested commit message. Suggest Git commands in text only; let the owner execute them. Do not proceed to the next phase without approval.

## 9. Testing and completion criteria

Use the actual available package scripts; inspect `package.json` rather than assuming commands. Run relevant lint, unit, API, frontend, integration and build checks. Add targeted tests for the change, including negative cases where applicable.

A feature is complete only when:

- Its functional acceptance criteria are met and frontend/API behavior is integrated where required.
- Server-side permissions reject cross-school access, unauthorized roles, unassigned classes/subjects and invalid state changes.
- Data validation and uniqueness/integrity constraints hold; relevant failure and edge cases are tested.
- The UI follows the existing Figma design system, works responsively and handles loading, empty and error states.
- Relevant tests and builds pass, or any inability to run them is clearly reported. No secrets, real student data, unauthorized paid dependencies or deferred features are introduced.

## 10. Handoff after each task

Report concisely: what changed, files affected, checks run and their actual results, assumptions/open decisions, known limitations and the next logical task. If a check was skipped or failed, say so. Do not claim deployment, full completion or verified functionality without evidence. Keep the documentation aligned with approved decisions, and do not silently rewrite scope.
