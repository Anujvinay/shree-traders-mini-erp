import type { Express } from 'express';
import { Router } from 'express';
import { createAuthRouter } from './auth.routes.js';
import { createCustomerRouter } from './customer.routes.js';
import { createDashboardRouter } from './dashboard.routes.js';
import { healthRouter } from './health.routes.js';
import { createInventoryRouter } from './inventory.routes.js';
import { createInvoiceRouter } from './invoice.routes.js';
import { createOrderRouter } from './order.routes.js';
import { createProductRouter } from './product.routes.js';
import type { RouteDependencies } from './routeTypes.js';

export const createApiRouter = (dependencies: RouteDependencies) => {
  const router = Router();
  router.use(healthRouter);
  router.use(createAuthRouter(dependencies));
  router.use(createCustomerRouter(dependencies));
  router.use(createProductRouter(dependencies));
  router.use(createInventoryRouter(dependencies));
  router.use(createOrderRouter(dependencies));
  router.use(createInvoiceRouter(dependencies));
  router.use(createDashboardRouter(dependencies));
  return router;
};

export const registerRoutes = (
  app: Express,
  auth: RouteDependencies['auth'],
  secret: string,
  loginLimiter: RouteDependencies['loginLimiter'],
) => {
  app.use('/api', createApiRouter({ auth, secret, loginLimiter }));
};
