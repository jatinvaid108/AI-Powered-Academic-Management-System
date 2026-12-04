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

1. Copy `.env.example` to `.env` only if you need to change public local settings.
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

The approved School Admin dashboard has been connected only to `GET /api/admin/overview`. Examination data and AI insights stay visibly unavailable until their dedicated F2+ integrations; F1 does not fabricate completed records, insights, or actions.

## Deployment boundary

Netlify must proxy same-origin `/api` to the Render backend before cookie/CSRF hosting behavior can be considered verified. No deployment configuration or provider change is included in F1.
