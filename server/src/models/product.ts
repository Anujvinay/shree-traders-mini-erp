import mongoose, { Schema } from 'mongoose';
const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: String,
    unit: { type: String, enum: ['Pcs', 'Kg', 'Box'], default: 'Pcs' },
    price: { type: Number, min: 0, required: true },
    gstRate: { type: Number, enum: [0, 5, 12, 18, 28], default: 18 },
    stock: { type: Number, min: 0, default: 0 },
    reorderLevel: { type: Number, min: 0, default: 10 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
productSchema.index({ active: 1, createdAt: -1, _id: 1 });
productSchema.index({ active: 1, stock: 1, _id: 1 });
export const Product = mongoose.model('Product', productSchema);
