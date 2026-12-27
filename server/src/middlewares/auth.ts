import type { NextFunction, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models.js';
import type { Role } from '../models.js';
import type { AuthRequest } from '../types.js';
import { readSessionCookie } from '../config/session.js';
export const asyncRoute =
  (
    handler: (req: AuthRequest, res: Response, next: NextFunction) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    handler(req as AuthRequest, res, next).catch(next);
  };
export const createAuth = (secret: string): RequestHandler =>
  asyncRoute(async (req, res, next) => {
    const token = readSessionCookie(req.headers.cookie);
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    try {
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
      if (
        typeof payload !== 'object' ||
        !payload ||
        typeof payload.id !== 'string' ||
        typeof payload.sessionVersion !== 'number'
      )
        return res.status(401).json({ message: 'Invalid token' });
      const user = await User.findById(payload.id).select(
        '_id name email role sessionVersion active',
      );
      if (!user || user.active === false || (user.sessionVersion ?? 0) !== payload.sessionVersion)
        return res.status(401).json({ message: 'Invalid or expired session' });
      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role as Role,
      };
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
