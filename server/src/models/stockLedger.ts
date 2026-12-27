import mongoose, { Schema } from 'mongoose';
const stockLedgerSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    change: { type: Number, required: true },
    balance: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);
stockLedgerSchema.index({ product: 1, createdAt: 1, _id: 1 });
export const StockLedger = mongoose.model('StockLedger', stockLedgerSchema);
