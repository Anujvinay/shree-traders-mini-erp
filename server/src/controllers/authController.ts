import type { Response } from 'express';
import { z } from 'zod';
import type { AuthRequest } from '../types.js';
import { currentUser, invalidateSession, login } from '../services/authService.js';
import { clearSessionCookie, serializeSessionCookie } from '../config/session.js';
export const loginController = async (req: AuthRequest, res: Response, secret: string) => {
  const body = z
    .object({
      email: z.string().trim().email().max(254),
      password: z.string().min(8).max(128),
    })
    .parse(req.body);
  const result = await login(body.email, body.password, secret);
  if (!result) return res.status(401).json({ message: 'Invalid email or password' });
  res.setHeader('Set-Cookie', serializeSessionCookie(result.token));
  return res.json(result.user);
};
export const meController = async (req: AuthRequest, res: Response) => {
  const user = await currentUser(req.user!.id);
  if (!user) return res.status(401).json({ message: 'Session user no longer exists' });
  return res.json(user);
};
export const logoutController = async (req: AuthRequest, res: Response) => {
  if (req.user) await invalidateSession(req.user.id);
  res.setHeader('Set-Cookie', clearSessionCookie());
  return res.status(204).send();
};
