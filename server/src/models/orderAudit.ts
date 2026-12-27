import mongoose, { Schema } from 'mongoose';

export const ORDER_AUDIT_ACTIONS = [
  'ORDER_CREATED',
  'ORDER_UPDATED',
  'ORDER_CONFIRMED',
  'ORDER_INVOICED',
  'ORDER_CANCELLED',
] as const;
export type OrderAuditAction = (typeof ORDER_AUDIT_ACTIONS)[number];

const orderAuditSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    orderNumber: { type: String, trim: true },
    action: { type: String, enum: ORDER_AUDIT_ACTIONS, required: true },
    actor: {
      id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      name: { type: String, required: true },
      email: { type: String, required: true },
      role: { type: String, enum: ['admin', 'sales'], required: true },
    },
    previousStatus: { type: String, enum: ['draft', 'confirmed', 'invoiced', 'cancelled'] },
    resultingStatus: { type: String, enum: ['draft', 'confirmed', 'invoiced', 'cancelled'] },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  { versionKey: false },
);
orderAuditSchema.index({ order: 1, createdAt: 1, _id: 1 });

export const OrderAudit = mongoose.model('OrderAudit', orderAuditSchema);
