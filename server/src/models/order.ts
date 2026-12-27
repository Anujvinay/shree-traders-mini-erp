import mongoose, { Schema } from 'mongoose';
const line = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    sku: String,
    quantity: { type: Number, min: 1, required: true },
    unitPrice: { type: Number, min: 0, required: true },
    gstRate: { type: Number, min: 0, required: true },
    taxable: Number,
    tax: Number,
    discount: { type: Number, default: 0 },
    total: Number,
  },
  { _id: false },
);
export const Order = mongoose.model(
  'Order',
  new Schema(
    {
      orderNumber: { type: String, unique: true, sparse: true },
      customer: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
      lines: { type: [line], validate: (v: unknown[]) => v.length > 0 },
      placeOfSupply: { type: String, required: true, match: /^\d{2}$/ },
      shippingStateCode: { type: String, required: true, match: /^\d{2}$/ },
      status: {
        type: String,
        enum: ['draft', 'confirmed', 'invoiced', 'cancelled'],
        default: 'draft',
      },
      subtotal: { type: Number, min: 0 },
      tax: { type: Number, min: 0 },
      total: { type: Number, min: 0 },
      confirmedAt: Date,
      createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true },
  ),
);
