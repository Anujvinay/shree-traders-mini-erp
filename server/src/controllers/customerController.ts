import type { Response } from 'express';
import type { AuthRequest } from '../types.js';
import { parseList, idSchema } from '../validators/index.js';
import {
  createCustomer,
  deactivateCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} from '../services/customerService.js';
export const list = async (req: AuthRequest, res: Response) => {
  const query = parseList(req, ['name', 'createdAt'] as const, 'createdAt', 'desc');
  res.json(await listCustomers(query));
};
export const detail = async (req: AuthRequest, res: Response) => {
  const result = await getCustomer(idSchema.parse(req.params.id));
  if (!result) return res.status(404).json({ message: 'Customer not found' });
  res.json(result);
};
export const create = async (req: AuthRequest, res: Response) =>
  res.status(201).json(await createCustomer(req.body as unknown));
export const update = async (req: AuthRequest, res: Response) =>
  res.json(await updateCustomer(idSchema.parse(req.params.id), req.body as unknown));
export const deactivate = async (req: AuthRequest, res: Response) =>
  res.json(await deactivateCustomer(idSchema.parse(req.params.id)));
