import type { Response } from 'express';
import { z } from 'zod';
import type { AuthRequest } from '../types.js';
import { currentUser, login } from '../services/authService.js';
export const loginController = async (req: AuthRequest, res: Response, secret: string) => {
  const body = z.object({ email: z.string().email(), password: z.string().min(8) }).parse(req.body);
  const result = await login(body.email, body.password, secret);
  if (!result) return res.status(401).json({ message: 'Invalid email or password' });
  return res.json(result);
};
export const meController = async (req: AuthRequest, res: Response) => {
  const user = await currentUser(req.user!.id);
  if (!user) return res.status(401).json({ message: 'Session user no longer exists' });
  return res.json(user);
};
