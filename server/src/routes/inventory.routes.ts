import { Router } from 'express';
import { asyncRoute } from '../middlewares/auth.js';
import * as products from '../controllers/productController.js';
import type { RouteDependencies } from './routeTypes.js';

export const createInventoryRouter = ({ auth }: RouteDependencies) => {
  const router = Router();
  router.get(
    '/inventory',
    auth,
    asyncRoute((req, res) => products.inventory(req, res)),
  );
  router.get(
    '/inventory/:productId/ledger',
    auth,
    asyncRoute((req, res) => products.stockLedger(req, res)),
  );
  return router;
};
