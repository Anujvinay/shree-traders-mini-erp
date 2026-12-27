import { Router } from 'express';
import { allow, asyncRoute } from '../middlewares/auth.js';
import * as customers from '../controllers/customerController.js';
import type { RouteDependencies } from './routeTypes.js';

export const createCustomerRouter = ({ auth }: RouteDependencies) => {
  const router = Router();
  router.get(
    '/customers',
    auth,
    asyncRoute((req, res) => customers.list(req, res)),
  );
  router.get(
    '/customers/:id',
    auth,
    asyncRoute((req, res) => customers.detail(req, res)),
  );
  router.post(
    '/customers',
    auth,
    asyncRoute((req, res) => customers.create(req, res)),
  );
  router.patch(
    '/customers/:id',
    auth,
    asyncRoute((req, res) => customers.update(req, res)),
  );
  router.delete(
    '/customers/:id',
    auth,
    allow('admin'),
    asyncRoute((req, res) => customers.deactivate(req, res)),
  );
  return router;
};
