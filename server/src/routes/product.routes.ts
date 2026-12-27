import { Router } from 'express';
import { allow, asyncRoute } from '../middlewares/auth.js';
import * as products from '../controllers/productController.js';
import type { RouteDependencies } from './routeTypes.js';

export const createProductRouter = ({ auth }: RouteDependencies) => {
  const router = Router();
  router.get(
    '/products',
    auth,
    asyncRoute((req, res) => products.list(req, res)),
  );
  router.get(
    '/products/:id',
    auth,
    asyncRoute((req, res) => products.detail(req, res)),
  );
  router.post(
    '/products',
    auth,
    allow('admin'),
    asyncRoute((req, res) => products.create(req, res)),
  );
  router.patch(
    '/products/:id',
    auth,
    allow('admin'),
    asyncRoute((req, res) => products.update(req, res)),
  );
  router.delete(
    '/products/:id',
    auth,
    allow('admin'),
    asyncRoute((req, res) => products.deactivate(req, res)),
  );
  return router;
};
