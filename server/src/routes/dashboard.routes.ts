import { Router } from 'express';
import { asyncRoute } from '../middlewares/auth.js';
import { get as getDashboard } from '../controllers/dashboardController.js';
import type { RouteDependencies } from './routeTypes.js';

export const createDashboardRouter = ({ auth }: RouteDependencies) => {
  const router = Router();
  router.get(
    '/dashboard',
    auth,
    asyncRoute((req, res) => getDashboard(req, res)),
  );
  return router;
};
