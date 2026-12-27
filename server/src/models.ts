import mongoose, { Schema } from 'mongoose';

export type Role = 'admin' | 'sales';
export const SELLER_STATE_CODE = '23';
export const User = mongoose.model(
  'User',
  new Schema(
    {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      passwordHash: { type: String, required: true },
      role: { type: String, enum: ['admin', 'sales'], default: 'sales' },
    },
    { timestamps: true },
  ),
);
export const Customer = mongoose.model(
  'Customer',
  new Schema(
    {
      name: { type: String, required: true, trim: true },
      email: { type: String, trim: true, lowercase: true },
      phone: { type: String, required: true },
      address: { type: String, default: '' },
      gstin: { type: String, uppercase: true, match: /^[0-9]{2}[A-Z0-9]{13}$/ },
      stateCode: { type: String, required: true, match: /^\d{2}$/ },
      active: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
);
export const Product = mongoose.model(
  'Product',
  new Schema(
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
  ),
);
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
const sellerSnapshot = new Schema(
  { name: String, address: String, stateCode: String },
  { _id: false },
);
const buyerSnapshot = new Schema(
  { name: String, email: String, phone: String, address: String, gstin: String, stateCode: String },
  { _id: false },
);
const invoiceItem = new Schema(
  {
    name: String,
    sku: String,
    quantity: Number,
    unit: String,
    unitPrice: Number,
    gstRate: Number,
    taxable: Number,
    tax: Number,
    total: Number,
  },
  { _id: false },
);
export const Invoice = mongoose.model(
  'Invoice',
  new Schema(
    {
      invoiceNumber: { type: String, unique: true },
      order: { type: Schema.Types.ObjectId, ref: 'Order', unique: true },
      issuedAt: { type: Date, default: Date.now },
      invoiceDate: { type: Date, default: Date.now },
      subtotal: { type: Number, min: 0 },
      cgst: { type: Number, min: 0 },
      sgst: { type: Number, min: 0 },
      igst: { type: Number, min: 0 },
      total: { type: Number, min: 0 },
      amountInWords: String,
      seller: sellerSnapshot,
      buyer: buyerSnapshot,
      items: { type: [invoiceItem], default: [] },
    },
    { timestamps: true },
  ),
);
export const StockLedger = mongoose.model(
  'StockLedger',
  new Schema(
    {
      product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
      change: { type: Number, required: true },
      balance: { type: Number, required: true, min: 0 },
      reason: { type: String, required: true },
      order: { type: Schema.Types.ObjectId, ref: 'Order' },
      createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true },
  ),
);
const counterSchema = new Schema(
  {
    name: { type: String, required: true },
    year: { type: Number, required: true },
    value: { type: Number, default: 0 },
  },
  { timestamps: true },
);
counterSchema.index({ name: 1, year: 1 }, { unique: true });
export const Counter = mongoose.model('Counter', counterSchema);
