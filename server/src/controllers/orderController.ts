import type { Response } from 'express';
import { z } from 'zod';
import type { AuthRequest } from '../types.js';
import { idSchema, orderInput, parseList } from '../validators/index.js';
import {
  confirmOrder,
  cancelOrder,
  createOrder,
  editOrder,
  getOrder,
  listOrders,
  listOrderAudits,
} from '../services/orderService.js';
export const create = async (req: AuthRequest, res: Response) => {
  const order = await createOrder(orderInput.parse(req.body), req.user!);
  res.status(201).json(await order!.populate('customer'));
};
export const list = async (req: AuthRequest, res: Response) => {
  const query = parseList(req, ['orderNumber', 'createdAt', 'total'] as const, 'createdAt', 'desc');
  const status =
    typeof req.query.status === 'string'
      ? z.enum(['draft', 'confirmed', 'invoiced', 'cancelled']).parse(req.query.status)
      : undefined;
  res.json(await listOrders(query, status));
};
export const detail = async (req: AuthRequest, res: Response) => {
  const order = await getOrder(idSchema.parse(req.params.id));
  if (!order) return res.status(404).json({ message: 'Order not found' });
  res.json(order);
};
export const edit = async (req: AuthRequest, res: Response) =>
  res.json(await editOrder(idSchema.parse(req.params.id), orderInput.parse(req.body), req.user!));
export const confirm = async (req: AuthRequest, res: Response) =>
  res.json(await confirmOrder(idSchema.parse(req.params.id), req.user!));
export const cancel = async (req: AuthRequest, res: Response) =>
  res.json(await cancelOrder(idSchema.parse(req.params.id), req.user!));
export const audit = async (req: AuthRequest, res: Response) => {
  const page = typeof req.query.page === 'string' ? Number(req.query.page) : 1;
  const limit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 20;
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100)
    return res.status(400).json({ message: 'Invalid pagination' });
  res.json(await listOrderAudits(idSchema.parse(req.params.id), page, limit));
};
