import type { NextFunction, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '../models.js';
import type { AuthRequest } from '../types.js';
export const asyncRoute =
  (
    handler: (req: AuthRequest, res: Response, next: NextFunction) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    handler(req as AuthRequest, res, next).catch(next);
  };
export const createAuth = (secret: string): RequestHandler =>
  asyncRoute(async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    try {
      const payload = jwt.verify(token, secret);
      if (
        typeof payload !== 'object' ||
        !payload ||
        typeof payload.id !== 'string' ||
        (payload.role !== 'admin' && payload.role !== 'sales')
      )
        return res.status(401).json({ message: 'Invalid token' });
      req.user = { id: payload.id, role: payload.role };
      next();
    } catch {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
  });
export const allow =
  (...roles: Role[]): RequestHandler =>
  (req, res, next) => {
    const user = (req as AuthRequest).user;
    return user && roles.includes(user.role)
      ? next()
      : res.status(403).json({ message: 'Insufficient permissions' });
  };
