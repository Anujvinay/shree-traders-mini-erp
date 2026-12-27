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
} from '../services/orderService.js';
export const create = async (req: AuthRequest, res: Response) => {
  const order = await createOrder(orderInput.parse(req.body), req.user!.id);
  res.status(201).json(await order.populate('customer'));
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
  res.json(await editOrder(idSchema.parse(req.params.id), orderInput.parse(req.body)));
export const confirm = async (req: AuthRequest, res: Response) =>
  res.json(await confirmOrder(idSchema.parse(req.params.id), req.user!.id));
export const cancel = async (req: AuthRequest, res: Response) =>
  res.json(await cancelOrder(idSchema.parse(req.params.id), req.user!.id));
