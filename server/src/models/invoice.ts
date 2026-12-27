import mongoose, { Schema } from 'mongoose';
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
const invoiceSchema = new Schema(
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
);
invoiceSchema.index({ issuedAt: -1, _id: 1 });
export const Invoice = mongoose.model('Invoice', invoiceSchema);
