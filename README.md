# Shree Traders Mini ERP

Shree Traders Mini ERP is a full-stack trading operations application for customer, product, sales-order, inventory and invoice management. It provides role-based access for administrators and sales users, transactional stock control, GST-aware invoices, printable documents and downloadable PDF/Excel exports.

Live deployment: [shree-traders-mini-erp.onrender.com](https://shree-traders-mini-erp.onrender.com)

Repository: [github.com/Anujvinay/shree-traders-mini-erp](https://github.com/Anujvinay/shree-traders-mini-erp)

## Demo video

[Watch the 4-minute 11-second demo video on Google Drive](https://drive.google.com/file/d/1JsH6t9oqN8j4AYkRFoO7CnFaK9k79bs2/view?usp=sharing)

The video is an MP4 in 1920x1080 Full HD with selectable English and Hindi audio tracks and subtitles. It demonstrates Admin and Sales User authentication, the dashboard and charts, customer and product management, sales-order creation and confirmation, GST calculations, inventory deduction and stock ledger history, insufficient-stock rejection, cancellation and stock restoration, order audit history, invoice generation, PDF and Excel exports, and responsive mobile layout.

The video includes selectable English and Hindi audio tracks. Download the original MP4 and open it in VLC Media Player to switch audio tracks and subtitles. Google Drive preview may play only the default English audio track.

## Technology stack

- Frontend: React 19, TypeScript, React Router, Redux Toolkit, RTK Query, Vite, Tailwind CSS, Lucide, Recharts and Sonner
- Backend: Node.js, Express, TypeScript, Mongoose 9 and Zod 4
- Data and security: MongoDB Atlas, JWT in secure HttpOnly cookies, bcryptjs, Helmet, CORS, rate limiting and Pino structured logging
- Documents and exports: jsPDF, browser printing and write-excel-file
- Verification: Jest, Vitest, React Testing Library, Node test runner, Supertest, TypeScript, ESLint, Prettier and npm audit

## Architecture

The monorepo separates the React client from the layered Express server:

```text
server/src/
  routes/          endpoint registration and route-level middleware
  controllers/     HTTP parsing and response handling
  services/        business logic, persistence and transaction boundaries
  models/          Mongoose schemas and indexes
  validators/      Zod request validation
  middlewares/     authentication, security, request context and errors
  domain.ts        GST, money, stock and amount-in-words rules

client/src/
  app/              store, theme, routing boundaries and notifications
  features/         auth, dashboard, customers, products, orders, inventory and invoices
  components/       shared UI, dialogs, tables and formatters
  layouts/          authenticated shell and navigation
  services/         RTK Query, PDF, Excel and export utilities
  hooks/            reusable client hooks
  styles.css        theme, component, responsive and print styles
```

Routes register endpoints, controllers handle HTTP concerns, and services own business rules and transaction boundaries. The client uses typed RTK Query requests with authenticated cookies; PDF and Excel generators are lazy-loaded when selected.

## Local installation

Prerequisites: Node.js 20 or newer, npm 10 or newer, and a MongoDB Atlas cluster with transaction support.

```powershell
npm install
Copy-Item server/.env.example server/.env
```

Configure `server/.env` locally. Never commit or print this file.

| Variable                           | Purpose                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------- |
| `PORT`                             | API port; defaults to `4000`                                                     |
| `NODE_ENV`                         | Runtime environment                                                              |
| `MONGODB_URI`                      | Application MongoDB URI, targeting `shree_traders_erp` locally                   |
| `MONGODB_TEST_URI`                 | Explicit isolated test URI, targeting `shree_traders_erp_test`                   |
| `JWT_SECRET`                       | JWT signing key; production values must be at least 32 characters                |
| `CLIENT_ORIGIN` / `CLIENT_ORIGINS` | Exact trusted browser origin or comma-separated allowlist                        |
| `SWAGGER_ENABLED`                  | Set to `true` to expose Swagger documentation; disabled by default               |
| `LOG_LEVEL`                        | Pino log level; defaults to `info` in production                                 |
| `SHUTDOWN_TIMEOUT_MS`              | Graceful-shutdown timeout; defaults to `10000` ms and must be at least `1000` ms |

Start the API and Vite client together or independently:

```powershell
npm run dev
npm run dev --workspace server
npm run dev --workspace client
```

The API runs at `http://localhost:4000`; Vite runs at `http://localhost:5173` and proxies `/api` requests.

## Authentication and seed data

Authentication uses secure HttpOnly, SameSite cookies. Admin and Sales User roles are enforced at the route boundary. Admin-only operations include product/customer administration, confirmed-order cancellation and other protected management actions; Sales Users can perform permitted sales workflows without administrative access.

After configuring `MONGODB_URI`, the idempotent development seed creates or preserves two users, five customers, ten products and opening stock ledger entries:

```powershell
npm run seed --workspace server
```

Local development fixtures:

- Admin: `admin@shreetraders.in` / `Admin@123`
- Sales User: `sales@shreetraders.in` / `Sales@123`

These credentials are for local development only. The seed command fails closed in production, and production deployments must provision unique credentials through an approved operational process.

## Functional modules and bonuses

- Authentication with secure sessions and Admin/Sales User role-based authorization
- Customer CRUD with GSTIN/state validation, search and pagination
- Product CRUD with SKU uniqueness, GST rates, reorder thresholds and protected stock fields
- Draft sales orders with multiple lines, server-authoritative pricing and quantity editing
- Transactional order confirmation with guarded stock deduction and rollback on insufficient stock
- Admin-only confirmed-order cancellation with exactly-once stock restoration and compensating ledger entries
- Inventory, low-stock filtering, paginated stock ledger and accurate running balances
- Invoice generation with immutable historical line-price snapshots, CGST/SGST or IGST, totals and amount-in-words
- Invoice printing and lazy-loaded A4 PDF download with wrapping and multi-page support
- Lazy-loaded Excel exports for customers, products, orders, inventory and invoices, honoring active filters and protecting against formula injection
- Dashboard metrics and charts based on actual API data
- Append-only order audit history with authenticated, chronological pagination
- Opt-in Swagger UI and OpenAPI JSON at `/api/docs` and `/api/openapi.json`
- Persisted dark mode by default, accessible light mode, responsive layouts with in-container table scrolling and mobile-safe form dialogs, and printable invoice styling

Product prices are server-authoritative. The API derives order rates from the current product record, while confirmed orders and invoices preserve historical rate snapshots. GST is calculated on the server: Madhya Pradesh state code `23` uses CGST/SGST and interstate orders use IGST. Financial values are rounded to two decimal places.

Order and invoice numbers use transaction-safe counters in `SO-YYYY-0001` and `INV-YYYY-0001` formats. Stock, ledger, invoice and audit changes are protected by MongoDB transactions.

## Docker Compose

The Compose stack is intended for local development. It runs a private, persistent, single-node MongoDB replica set for transaction compatibility; it is not production high availability and does not connect to Atlas by default.

```powershell
$env:JWT_SECRET = 'replace-with-a-local-secret-at-least-32-characters'
docker compose -p shree-traders-phase9 up --build -d
docker compose -p shree-traders-phase9 ps
Invoke-WebRequest http://localhost:18080/api/health
```

The frontend is available at `http://localhost:18080`. Nginx serves the SPA, disables caching for HTML and API responses, caches fingerprinted assets immutably, and proxies same-origin `/api` requests. MongoDB is not published to the host. Demo data is never seeded automatically; use the explicit local seed command only after the stack is healthy:

```powershell
docker compose -p shree-traders-phase9 run --rm -e NODE_ENV=development backend node server/dist/seed.js
```

Production startup disables automatic Mongoose index creation. Provision indexes explicitly before accepting traffic:

```powershell
npm run indexes:provision --workspace server
```

This uses idempotent `createIndexes()` calls and does not drop indexes, synchronize destructively or modify documents.

## API documentation, CI and deployment

Set `SWAGGER_ENABLED=true` to enable the OpenAPI 3.0 JSON document and Swagger UI. Documentation is opt-in and contains no credentials or private records.

GitHub Actions is configured for the `main` branch. The workflow runs quality checks, backend/domain/frontend/integration tests against an isolated MongoDB replica set, production builds, a production-only audit, Docker build verification and a full-history Gitleaks scan. The production audit is configured to fail on any production dependency vulnerability. Remote workflow status and full-history secret-scan results should be confirmed in the repository’s Actions tab; this README does not claim a remote run that has not been observed here. Dependabot monitors npm and GitHub Actions dependencies.

The live Render deployment requires HTTPS, exact trusted origins, secure cookies, a managed secret store and a correctly configured reverse proxy. Render free-tier instances may cold-start after inactivity.

## Verification

```powershell
npm run build --workspace server
npm run build --workspace client
npm test --workspace server
npm run test:unit
npm run test:frontend
npm run test:integration --workspace server
npm run test:excel
npm run check:utf8
npm run typecheck
npm run lint
npm run format:check
npm audit --json
npm audit --omit=dev --json
```

Latest verified local results:

- Backend and frontend production builds: passed
- Domain tests: 6/6 passed
- Jest backend unit tests: 13/13 passed
- Vitest frontend tests: 22/22 passed
- MongoDB Atlas integration tests: 32/32 passed against isolated `shree_traders_erp_test`
- Total recorded test executions: 73 (6 domain + 13 Jest backend + 22 Vitest frontend + 32 MongoDB integration)
- Excel workbook regression: passed, including worksheet contents, typed cells, filters and formula safety
- UTF-8, TypeScript, ESLint, Prettier and `git diff --check`: passed
- Production-only audit: exit code 0, zero vulnerabilities
- Full audit: exit code 1 with 18 documented development-only Jest/glob/minimatch advisories

The repository has no browser E2E harness. Responsive, keyboard and screen-reader verification is performed separately; exact `390x844` and `320x640` viewport checks passed. No complete WCAG or Lighthouse performance claim is made.

The latest independent responsive review accepted the in-container table scrolling, reachable rightmost actions, and mobile form-dialog width, stacking and scrolling fixes. The implementation preserves desktop layout, dark/light themes, modal focus management and body-scroll restoration.

## Known limitations and security notes

- The local Compose MongoDB is a single-node replica set, not production high availability.
- The free-tier Render service can have cold starts and should not be treated as a high-availability deployment without an appropriate paid topology.
- Production must use HTTPS, `Secure` HttpOnly cookies, exact `CLIENT_ORIGINS`, a managed `JWT_SECRET` and protected MongoDB credentials.
- Configure reverse-proxy trust only after documenting the actual topology and trusted hop count; it is not enabled blindly by default.
- The full npm audit retains 18 development-only advisories; the production-only audit is clean. Docker Scout image scanning was not verified because it requires Docker Hub authentication.
- PDF generation uses jsPDF standard fonts and renders currency as `INR` for reliable encoding.
- Broader browser automation, richer audit filtering and additional frontend feature-flow coverage remain possible future improvements.

Actual `.env` files, credentials, assignment PDFs, internal `.local-dev` material, screenshots, `node_modules`, coverage, build output, logs and temporary files are excluded from Git.
