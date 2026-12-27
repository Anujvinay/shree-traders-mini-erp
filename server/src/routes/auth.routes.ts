import { Router } from 'express';
import { asyncRoute } from '../middlewares/auth.js';
import { loginController, logoutController, meController } from '../controllers/authController.js';
import type { RouteDependencies } from './routeTypes.js';

export const createAuthRouter = ({ auth, secret, loginLimiter }: RouteDependencies) => {
  const router = Router();
  router.post(
    '/auth/login',
    loginLimiter,
    asyncRoute((req, res) => loginController(req, res, secret)),
  );
  router.get(
    '/auth/me',
    auth,
    asyncRoute((req, res) => meController(req, res)),
  );
  router.post(
    '/auth/logout',
    auth,
    asyncRoute((req, res) => logoutController(req, res)),
  );
  return router;
};
