# Shree Traders Mini ERP

Shree Traders Mini ERP is a MERN-style trading operations application covering authentication, customers, products, sales orders, GST-aware invoicing, inventory movements, stock ledger history and dashboard summaries.

## Technology stack

- Frontend: React 19, React Router, Redux Toolkit, RTK Query, TypeScript, Vite, Lucide icons, Recharts, Sonner, jsPDF and write-excel-file
- Backend: Node.js, Express, TypeScript and Mongoose 9
- Data and security: MongoDB Atlas, JWT in secure HttpOnly cookies, bcryptjs, Zod 4, Helmet, CORS, rate limiting and Pino structured logging
- Verification: Jest, Vitest/React Testing Library, Node test runner, Supertest, TypeScript builds and npm audit

## Project structure

```text
server/src/
  routes/          module routers and central API registration
  controllers/     HTTP parsing and response handling
  services/        business logic, persistence and transaction boundaries
  models/          feature-specific Mongoose schemas and indexes
  models.ts        compatibility export barrel
  domain.ts        GST, money and amount-in-words calculations
client/src/
  app/             Redux store and theme provider
  features/        dashboard, customers, products, orders, inventory and invoices
  components/      shared UI primitives and formatters
  layouts/         authenticated application shell and navigation
  services/        RTK Query, PDF, Excel and export pagination utilities
  styles.css       base, component, responsive/print and theme styles
  types/           shared frontend types
  App.tsx          routed application composition
```

Business logic is kept in backend services rather than route handlers. Stock-changing operations, order confirmation, cancellation, invoice creation and sequence generation use transactional service boundaries.

The request flow is `Express middleware → /api` module router → controller → validator/service → Mongoose model or transaction → JSON response`. Authentication and RBAC middleware run at the route boundary; centralized error handling remains last in the application middleware chain. The frontend flow is `React route → feature page → typed RTK Query endpoint → authenticated cookie request → server response/cache invalidation`; PDF and Excel generators are loaded only when their actions are selected.

Backend routes are grouped in `server/src/routes/auth.routes.ts`, `customer.routes.ts`, `product.routes.ts`, `inventory.routes.ts`, `order.routes.ts`, `invoice.routes.ts` and `dashboard.routes.ts`, with health handling in `health.routes.ts` and composition in `routes/index.ts`. Order audit endpoints remain in the order router. Frontend pages remain colocated with their feature; shared dialogs, tables, loading states and formatters remain under `components/`.

## Installation and configuration

Prerequisites:

- Node.js 20 or newer
- npm 10 or newer
- MongoDB Atlas cluster with transaction support

Install and create a local environment file:

```powershell
npm install
Copy-Item server/.env.example server/.env
```

Configure `server/.env` locally. Never commit this file or print its values.

| Variable              | Purpose                                                                                              |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| `PORT`                | API port; defaults to `4000`                                                                         |
| `NODE_ENV`            | Runtime environment                                                                                  |
| `MONGODB_URI`         | Development Atlas URI targeting `shree_traders_erp`                                                  |
| `MONGODB_TEST_URI`    | Separate Atlas URI targeting `shree_traders_erp_test`                                                |
| `JWT_SECRET`          | JWT signing key; production values must be at least 32 characters                                    |
| `CLIENT_ORIGIN`       | Allowed browser origin, normally `http://localhost:5173`                                             |
| `CLIENT_ORIGINS`      | Optional comma-separated allowlist for multiple browser origins                                      |
| `SWAGGER_ENABLED`     | Set explicitly to `true` to expose `/api/docs` and `/api/openapi.json`; defaults off                 |
| `LOG_LEVEL`           | Pino level (`silent`, `error`, `warn`, `info`, `debug` or `trace`); defaults to `info` in production |
| `SHUTDOWN_TIMEOUT_MS` | Graceful-shutdown timeout; defaults to `10000` ms and supports values of at least `1000` ms          |

The test suite requires an explicit `MONGODB_TEST_URI` and refuses to clean or test a database whose name is not exactly `shree_traders_erp_test`.

## Start the application

```powershell
npm run dev
npm run dev --workspace server
npm run dev --workspace client
```

The API runs on `http://localhost:4000`. Vite runs on `http://localhost:5173` and proxies `/api` requests to the API.

## Seed data

After configuring `MONGODB_URI`, run:

```powershell
npm run seed --workspace server
```

The idempotent development seed creates or preserves:

- Two users: one Admin and one Sales User
- Five customers
- Ten products with mixed GST rates and stock thresholds
- Opening stock ledger entries

Demo logins:

- Admin: `admin@shreetraders.in` / `Admin@123`
- Sales User: `sales@shreetraders.in` / `Sales@123`

These are development fixtures only and must not be reused as production credentials.
The seed command is disabled when `NODE_ENV=production`; production deployments must provision users through an approved operational process.

## Implemented modules

- JWT authentication in an HttpOnly, SameSite cookie with logout invalidation, stale-user handling and role-based authorization for Admin and Sales User workflows.
- Customer CRUD, GSTIN/state validation, search and pagination.
- Product CRUD, unique SKU handling, GST rates, reorder thresholds and protected stock fields.
- Draft sales orders with multiple lines, server-side pricing and quantity editing.
- Transactional draft confirmation with guarded stock deduction and insufficient-stock rollback.
- Admin-only cancellation with exactly-once stock restoration and compensating ledger entries.
- Inventory list, low-stock filtering, paginated stock ledger, running balances, order references, users and timestamps.
- Invoice generation, immutable historical snapshots, CGST/SGST versus IGST, amount-in-words, print layout and lazy-loaded client-side A4 PDF download with multi-page wrapping.
- Excel exports for Customers, Products, Orders (with line items), Inventory and Invoices (with invoice items) honor active filters, retrieve all matching pages up to a safe 10,000-row limit, preserve typed financial/date cells, protect text from formula injection and lazy-load the generator only when requested.
- Dashboard metrics based on actual current-month sales, order status, top products and low stock.
- Dashboard status distribution and top-product quantity charts use the existing dashboard API data through lazy-loaded Recharts components. No sales trend is shown because the current API does not provide historical trend data.
- Sonner provides one theme-aware application toaster for successful mutations, export/download completion and mutation/export failures; inline validation and financial/stock errors remain visible.
- Append-only order audit events for creation, draft edits, confirmation, invoicing and cancellation. Audit reads are authenticated, chronological and paginated; failed transactions do not leave audit events.
- Opt-in Swagger UI and OpenAPI 3.0 JSON documentation at `/api/docs` and `/api/openapi.json`. Documentation contains no credentials or private records and is disabled unless `SWAGGER_ENABLED=true` is explicitly configured.
- Responsive enterprise interface with persisted dark mode by default and an accessible light theme alternative.

## Database and logging architecture

Default list and lifecycle access paths use schema-owned compound indexes for active customer/product creation ordering, inventory stock ordering, order creation/status/confirmation filtering and invoice issue ordering. Stock ledger and order audit history retain their deterministic `{ product/order, createdAt, _id }` indexes. Search remains bounded and escaped; unanchored name/SKU regex search is intentionally not represented as a misleading text index. Indexes are created idempotently by Mongoose and are verified in the isolated integration database; no production index migration is run automatically.

The API emits structured JSON logs through Pino and pino-http. Each request receives a server-generated internal `X-Request-Id`; a validated incoming identifier is retained only as an external correlation field in logs. Request logs contain method, sanitized path, status and duration but never bodies, query strings, cookies, authorization headers, tokens, passwords or financial payloads. Pino redaction covers credential and cookie fields, and `LOG_LEVEL` controls verbosity. Startup, MongoDB connection failures and graceful shutdown are logged with safe metadata only.

### Production index provisioning

Production application startup disables Mongoose automatic index creation. Before starting application traffic on a new or changed production deployment, configure the production `MONGODB_URI` and run `npm run indexes:provision --workspace server`. This command connects to the configured database and calls each model's idempotent `createIndexes()` operation; it never drops indexes, synchronizes destructively, clears collections or changes documents. Verify the command's reported database name before starting the API. The normal application process then starts with `autoIndex: false` in production. Development and test behavior remains unchanged, and integration setup explicitly creates its indexes in `shree_traders_erp_test`.

Graceful shutdown allows active requests to complete, closes idle connections, disconnects MongoDB, and has a 10-second default forced-termination fallback. Set `SHUTDOWN_TIMEOUT_MS` to a value of at least 1000 milliseconds when deployment topology requires a different grace period.

## Local Docker Compose

Docker Desktop with the Linux engine, Compose v2, and at least 4 GB available to Docker are required. The Phase 9 stack is intentionally local-only: MongoDB is a private, persistent single-node replica set for transaction compatibility, not production high availability. It never uses Atlas credentials or connects to Atlas by default.

Start the isolated project with a locally chosen secret (PowerShell example):

```powershell
$env:JWT_SECRET = 'replace-with-a-local-secret-at-least-32-characters'
docker compose -p shree-traders-phase9 up --build -d
```

The frontend is available only on the local host at `http://localhost:18080`. Nginx serves the SPA, marks root and SPA-fallback HTML `no-cache`, proxies same-origin `/api` requests to the backend, preserves cookies and response headers, disables API caching, and caches only fingerprinted static assets. MongoDB is not published to the host. The local Compose backend explicitly uses `NODE_ENV=development` so its HTTP-only local cookie can function without TLS; production remains `NODE_ENV=production` with mandatory `Secure` cookies and HTTPS. The Compose project provisions indexes before the backend accepts traffic; the provisioning step uses only idempotent, non-destructive `createIndexes()` calls.

Verify the stack with:

```powershell
docker compose -p shree-traders-phase9 ps
docker compose -p shree-traders-phase9 logs -f backend
Invoke-WebRequest http://localhost:18080/api/health
```

Demo data is never seeded automatically. After the stack is healthy, run the explicit local-only seed command:

```powershell
docker compose -p shree-traders-phase9 run --rm -e NODE_ENV=development backend node server/dist/seed.js
```

This creates the documented local demo users, customers and products in the Compose database only. Stop and restart without deleting the named volume with `docker compose -p shree-traders-phase9 stop` and `docker compose -p shree-traders-phase9 start`; `docker compose -p shree-traders-phase9 down` removes containers and the private network but preserves the named database volume unless `--volumes` is explicitly supplied. Never use the local seed command in production.

GitHub Actions runs npm installation, quality checks, domain/Jest/Vitest/integration tests against an isolated replica set, builds, a production audit that fails on any production vulnerability, Docker build verification and a full-history Gitleaks scan. Dependabot monitors npm workspace dependencies and GitHub Actions. GitHub Actions execution and full-history Gitleaks verification are configured but remain pending until the workflow runs on GitHub.

## Pricing and invoice assumptions

Product price is server-authoritative. The order API accepts product IDs and quantities; it derives the rate from the current product record to prevent client-side price tampering. Draft edits recalculate from the current server price. Confirmed orders and generated invoices retain their historical line-price snapshots.

GST is calculated on the server. Madhya Pradesh state code `23` uses CGST/SGST; interstate orders use IGST. Financial values are rounded to two decimal places.

Order and invoice numbers use transaction-safe counters with `SO-YYYY-0001` and `INV-YYYY-0001` formats. Confirmation, cancellation and invoice generation preserve stock, ledger and invoice consistency through MongoDB transactions.

## Verification commands and latest results

```powershell
npm run build --workspace server
npm run build --workspace client
npm test --workspace server
npm run test:unit
npm run test:frontend
npm run test:unit -- --coverage
npm run test:frontend:coverage
npm run test:integration --workspace server
npm run test:excel
npm run check:utf8
npm run typecheck
npm run lint
npm run format:check
npm audit --json
npm audit --omit=dev --json
```

Latest verified results:

- Backend build: passed
- Frontend build: passed
- Domain tests: 6/6 passed
- Jest backend unit tests: 13/13 passed; compiled `server/dist/domain.js` coverage was 90.9% statements, 78% branches, 91.66% functions and 91.66% lines
- Vitest frontend tests: 18/18 passed; the existing full `client/src` coverage baseline was 16.97% statements, 13.19% branches, 12% functions and 17.76% lines before the focused feature tests
- Atlas integration tests: 32/32 passed against isolated `shree_traders_erp_test` (including audit, authorization, rollback, OpenAPI, index and request-correlation checks)
- Excel regression: passed; all seven worksheets, filters, typed cells and formula safety verified
- UTF-8 source check: passed across 71 source files
- TypeScript, ESLint and Prettier checks: passed
- Full audit: current exit code 1 with 18 remaining development-only Jest/glob/minimatch advisories; jsdom/parse5 high findings were remediated
- Production-only audit: exit code 0, zero vulnerabilities

The production-only audit is currently clean with zero vulnerabilities. The full audit retains 18 moderate development-only advisories. Docker Scout image vulnerability scanning was not verified locally because Docker Scout requires Docker Hub authentication; no image-scan result is claimed.

Phase 8 verification additionally passed the structured-logging redaction tests, backend and frontend TypeScript checks, ESLint, Prettier, UTF-8 validation and `git diff --check`. The client production build completed with Vite after allowing its esbuild subprocess to start.

Phase 10 frontend performance verification added route-level lazy loading for ERP pages and an application route error boundary. The measured client entry bundle decreased from 414.55 kB (130.28 kB gzip) to 389.42 kB (124.93 kB gzip); the existing PDF and Excel chunks remain lazy-loaded. Focused frontend tests passed 13/13, including modal accessibility and route-error fallback coverage. TypeScript, ESLint, Prettier, UTF-8 validation and `git diff --check` passed. The rebuilt local Compose frontend was healthy and served `/orders` with HTTP 200. No browser/Lighthouse measurement is claimed from this environment; responsive, keyboard and screen-reader review remains an independent browser verification item.

The frontend enhancement retained `lucide-react@0.468.0` already present in the client and added `recharts@3.11.3` (MIT) and `sonner@2.0.8` (MIT). Registry peer metadata supports React 19 and both packages have no reported production audit findings. The final entry bundle is 432.76 kB (137.30 kB gzip), while the lazy dashboard chunk containing Recharts is 447.60 kB (125.37 kB gzip); the served entry bundle contains no Recharts marker. Frontend tests pass 18/18. No sales trend chart was added because historical sales data is not available through the existing API.

The final Phase 10 accessibility remediation uses separate semantic action and link accent tokens. Measured contrast ratios are at least 4.5:1 for the reviewed brand mark, primary buttons, active navigation links and text buttons in both themes. Modal dialogs are rendered in a body-level layer so the application root is natively inert while a dialog is open; inert state is restored on close and unmount. Focus trapping, initial focus, Escape handling and trigger restoration remain covered by frontend tests. The focused suite now passes 14/14. Exact 390x844 emulation was not available in this Windows environment; the independent review recorded the browser's 502px minimum-width limitation.

The current full audit reports development-only Jest/glob/minimatch advisories. `jsdom` was upgraded from 26.1.0 to 29.1.1, resolving the high parse5 path. The Phase 7 Swagger packages introduced no findings, and the production-only audit remains clean. Remaining Jest toolchain upgrades are deferred because the available fixes require an unrelated major compatibility change or unsafe overrides.

The repository includes Jest backend unit tests, Vitest/React Testing Library frontend tests, targeted Excel and UTF-8 regression checks plus ESLint, Prettier and TypeScript gates. A browser E2E harness is not included; browser verification is performed separately during independent review.

## Current limitations and future improvements

- No browser E2E harness is included. The GitHub Actions CI workflow is configured but remote execution remains pending. Swagger/OpenAPI documentation is available only when explicitly enabled; frontend tests focus on high-value shared, feature, debounce, sorting-header, chart, notification and authentication-error behavior, with broader browser flow coverage remaining future work.
- PDF generation is loaded only when `Download PDF` is selected; the PDF uses jsPDF standard fonts and renders currency as `INR` for reliable encoding.
- Browser authentication uses secure HttpOnly cookies with origin protection and session invalidation. Production still requires HTTPS, exact trusted origins and a correctly configured reverse proxy.
- The interface is optimized for the assignment’s laptop/mobile layouts and uses print CSS for invoices; a production rollout would still require broader browser/device QA.
- Potential future work includes remote CI execution, authenticated container image scanning, richer audit filtering, broader frontend feature-flow coverage and browser automation.

## Security and repository hygiene

### Production deployment security

- Serve the frontend and API over HTTPS. The production session cookie is `Secure`, `HttpOnly`, `SameSite=Lax`, scoped to `/api`, and expires after eight hours.
- Deploy the frontend and API on the same site (same domain or compatible subdomains) so the SameSite cookie is sent as intended. Configure exact trusted browser origins with `CLIENT_ORIGINS`; do not use a wildcard with credentials.
- Store `JWT_SECRET` and MongoDB URIs in the deployment secret manager, use unique high-entropy values, rotate them through an approved process and never place them in source, logs or client bundles.
- Configure `app.set('trust proxy', ...)` only after documenting the actual reverse-proxy topology and trusted hop count. It is intentionally not enabled by default; rate-limit client-IP behavior must be verified during deployment.
- Do not run the development seed in production. The application does not seed demo accounts automatically, and the seed script now fails closed when `NODE_ENV=production`.

Actual `.env` files, the assignment PDF, internal `.local-dev` review material, screenshots, `node_modules`, build outputs, logs and temporary files are excluded by `.gitignore`. Only `.env.example`, source, tests, manifests, lockfiles and required public documentation belong in Git.
