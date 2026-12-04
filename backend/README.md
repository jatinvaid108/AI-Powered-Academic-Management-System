# Classwise backend foundation

Requires Node.js 24.x and npm. From `backend/`, run `npm ci` to install the locked dependencies. Package installation and the tests were initially checked with Node 22; repeat checks on the approved Node 24 runtime.

Copy `.env.example` to `.env` only if `.env` does not already exist. Configure `MONGODB_URI` privately with a URI for an authorized, isolated database and `JWT_SECRET` with a privately generated high-entropy secret of at least 32 characters. Set `APP_ORIGIN` to the exact browser origin, without a trailing slash. `NODE_ENV` and `APP_ENV` are required. `PORT`, `LOG_LEVEL` and `AI_PROVIDER` have defaults; `AI_MODEL` and `AI_API_KEY` are conditionally required when a provider other than `disabled` or `mock` is configured. The JWT secret is validated for future authentication; authentication and external AI are not implemented. Do not paste secrets into chat, logs or documentation.

Run `npm run dev` for local development or `npm start` for normal startup. Both load `.env` if present; existing process environment values take precedence. Startup requires valid configuration and a database connection. `GET /api/health` returns readiness, and returns 503 if the database disconnects. Run `npm run lint` and `npm test` for checks. Tests use fake readiness and do not connect to MongoDB.

Auto-index creation is disabled; database indexes need a reviewed setup process. Use an isolated replica-set-compatible test database for future transaction and index tests. Trust proxy is disabled until deployment forwarding is verified; the in-memory rate limiter is only a baseline and needs review before hosting behind proxies or multiple instances. CORS is not authentication or CSRF protection.

## Demo requests and pending database checks

The public `POST /api/demo-requests` endpoint uses MongoDB; automated HTTP tests inject a fake repository only in the tests. It returns 503 when persistence or its required unique submission-key index is unavailable. A guarded startup does not create indexes. Before enabling submissions, the owner must authorize a controlled index setup on the intended isolated database: `demoRequests` requires a unique `{ submissionKey: 1 }` index with partial filter `{ submissionKey: { $type: 'string' } }` and the documented `{ status: 1, createdAt: -1 }` index. Inspect existing records and indexes first; resolve conflicts with owner approval, never drop data automatically. The endpoint checks the unique index before each write.

With an authorized isolated database and private credentials configured, verify connection, index definitions and concurrent same-key requests, plus persistence and failure behavior. These checks are pending. Node 24, proxy/cold-start behavior, retention policy and actual Git ignore/tracking status also remain unverified. The optional form values are bounded strings until select options are approved. The draft inquiry status is `NEW`; no email or internal inquiry interface is implemented.

## Code organization

`src/config/` owns configuration, database connection helpers and logger setup; `src/app.js` composes Express middleware and routes; `src/server.js` starts the process, initializes the connection and handles shutdown. Shared request logging, not-found and error handling live in `src/middleware/`. As features are approved, place their routes, controllers, services, models and validation schemas together in feature folders under `src/modules/`. Add `src/integrations/` for external service adapters when required. These directories are not created until they contain actual code.
