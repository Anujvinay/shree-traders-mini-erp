import { Router } from 'express';
import { allow, asyncRoute } from '../middlewares/auth.js';
import * as orders from '../controllers/orderController.js';
import type { RouteDependencies } from './routeTypes.js';

export const createOrderRouter = ({ auth }: RouteDependencies) => {
  const router = Router();
  router.post(
    '/orders',
    auth,
    asyncRoute((req, res) => orders.create(req, res)),
  );
  router.get(
    '/orders',
    auth,
    asyncRoute((req, res) => orders.list(req, res)),
  );
  router.get(
    '/orders/:id',
    auth,
    asyncRoute((req, res) => orders.detail(req, res)),
  );
  router.get(
    '/orders/:id/audit',
    auth,
    asyncRoute((req, res) => orders.audit(req, res)),
  );
  router.patch(
    '/orders/:id',
    auth,
    asyncRoute((req, res) => orders.edit(req, res)),
  );
  router.post(
    '/orders/:id/confirm',
    auth,
    asyncRoute((req, res) => orders.confirm(req, res)),
  );
  router.post(
    '/orders/:id/cancel',
    auth,
    allow('admin'),
    asyncRoute((req, res) => orders.cancel(req, res)),
  );
  return router;
};
