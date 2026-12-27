import type { ClientSession } from 'mongoose';
import { Order, OrderAudit } from '../models.js';
import type { AuthUser } from '../types.js';
import type { OrderStatus } from './orderService.js';
import type { OrderAuditAction } from '../models.js';

export const appendOrderAudit = async (input: {
  orderId: string;
  orderNumber?: string;
  action: OrderAuditAction;
  actor: AuthUser;
  previousStatus?: OrderStatus;
  resultingStatus?: OrderStatus;
  session: ClientSession;
}) =>
  OrderAudit.create(
    [
      {
        order: input.orderId,
        orderNumber: input.orderNumber,
        action: input.action,
        actor: {
          id: input.actor.id,
          name: input.actor.name,
          email: input.actor.email,
          role: input.actor.role,
        },
        previousStatus: input.previousStatus,
        resultingStatus: input.resultingStatus,
      },
    ],
    { session: input.session },
  ).then(([audit]) => audit);

export const listOrderAudits = async (orderId: string, page: number, limit: number) => {
  const order = await Order.exists({ _id: orderId });
  if (!order) throw Object.assign(new Error('Order not found'), { status: 404 });
  const [data, total] = await Promise.all([
    OrderAudit.find({ order: orderId })
      .sort({ createdAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    OrderAudit.countDocuments({ order: orderId }),
  ]);
  return { data, total, page, limit };
};
