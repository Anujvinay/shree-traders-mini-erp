import type { Response } from 'express';
import type { AuthRequest } from '../types.js';
import { dashboard } from '../services/dashboardService.js';
export const get = async (_req: AuthRequest, res: Response) => res.json(await dashboard());
