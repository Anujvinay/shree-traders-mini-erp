import mongoose, { Schema } from 'mongoose';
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
