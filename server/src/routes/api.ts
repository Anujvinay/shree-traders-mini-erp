import type { Express } from 'express';
import { asyncRoute, allow } from '../middlewares/auth.js';
import { loginController, logoutController, meController } from '../controllers/authController.js';
import type { RequestHandler } from 'express';
import mongoose from 'mongoose';
import * as customers from '../controllers/customerController.js';
import * as products from '../controllers/productController.js';
import * as orders from '../controllers/orderController.js';
import * as invoices from '../controllers/invoiceController.js';
import { get as dashboard } from '../controllers/dashboardController.js';
export const registerRoutes = (
  app: Express,
  auth: ReturnType<typeof asyncRoute>,
  secret: string,
  loginLimiter: RequestHandler,
) => {
  app.get('/api/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1;
    return res
      .status(ready ? 200 : 503)
      .json({ ok: ready, database: ready ? 'ready' : 'unavailable' });
  });
  app.post(
    '/api/auth/login',
    loginLimiter,
    asyncRoute((req, res) => loginController(req, res, secret)),
  );
  app.get(
    '/api/auth/me',
    auth,
    asyncRoute((req, res) => meController(req, res)),
  );
  app.post(
    '/api/auth/logout',
    auth,
    asyncRoute((req, res) => logoutController(req, res)),
  );
  app.get(
    '/api/customers',
    auth,
    asyncRoute((req, res) => customers.list(req, res)),
  );
  app.get(
    '/api/customers/:id',
    auth,
    asyncRoute((req, res) => customers.detail(req, res)),
  );
  app.post(
    '/api/customers',
    auth,
    asyncRoute((req, res) => customers.create(req, res)),
  );
  app.patch(
    '/api/customers/:id',
    auth,
    asyncRoute((req, res) => customers.update(req, res)),
  );
  app.delete(
    '/api/customers/:id',
    auth,
    allow('admin'),
    asyncRoute((req, res) => customers.deactivate(req, res)),
  );
  app.get(
    '/api/products',
    auth,
    asyncRoute((req, res) => products.list(req, res)),
  );
  app.get(
    '/api/products/:id',
    auth,
    asyncRoute((req, res) => products.detail(req, res)),
  );
  app.post(
    '/api/products',
    auth,
    allow('admin'),
    asyncRoute((req, res) => products.create(req, res)),
  );
  app.patch(
    '/api/products/:id',
    auth,
    allow('admin'),
    asyncRoute((req, res) => products.update(req, res)),
  );
  app.delete(
    '/api/products/:id',
    auth,
    allow('admin'),
    asyncRoute((req, res) => products.deactivate(req, res)),
  );
  app.get(
    '/api/inventory',
    auth,
    asyncRoute((req, res) => products.inventory(req, res)),
  );
  app.get(
    '/api/inventory/:productId/ledger',
    auth,
    asyncRoute((req, res) => products.stockLedger(req, res)),
  );
  app.post(
    '/api/orders',
    auth,
    asyncRoute((req, res) => orders.create(req, res)),
  );
  app.get(
    '/api/orders',
    auth,
    asyncRoute((req, res) => orders.list(req, res)),
  );
  app.get(
    '/api/orders/:id',
    auth,
    asyncRoute((req, res) => orders.detail(req, res)),
  );
  app.get(
    '/api/orders/:id/audit',
    auth,
    asyncRoute((req, res) => orders.audit(req, res)),
  );
  app.patch(
    '/api/orders/:id',
    auth,
    asyncRoute((req, res) => orders.edit(req, res)),
  );
  app.post(
    '/api/orders/:id/confirm',
    auth,
    asyncRoute((req, res) => orders.confirm(req, res)),
  );
  app.post(
    '/api/orders/:id/invoice',
    auth,
    asyncRoute((req, res) => invoices.create(req, res)),
  );
  app.post(
    '/api/orders/:id/cancel',
    auth,
    allow('admin'),
    asyncRoute((req, res) => orders.cancel(req, res)),
  );
  app.get(
    '/api/invoices',
    auth,
    asyncRoute((req, res) => invoices.list(req, res)),
  );
  app.get(
    '/api/invoices/:id',
    auth,
    asyncRoute((req, res) => invoices.detail(req, res)),
  );
  app.get(
    '/api/dashboard',
    auth,
    asyncRoute((req, res) => dashboard(req, res)),
  );
};
