import { Router } from 'express';
import { asyncRoute } from '../middlewares/auth.js';
import * as invoices from '../controllers/invoiceController.js';
import type { RouteDependencies } from './routeTypes.js';

export const createInvoiceRouter = ({ auth }: RouteDependencies) => {
  const router = Router();
  router.post(
    '/orders/:id/invoice',
    auth,
    asyncRoute((req, res) => invoices.create(req, res)),
  );
  router.get(
    '/invoices',
    auth,
    asyncRoute((req, res) => invoices.list(req, res)),
  );
  router.get(
    '/invoices/:id',
    auth,
    asyncRoute((req, res) => invoices.detail(req, res)),
  );
  return router;
};
