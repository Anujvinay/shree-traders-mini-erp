import mongoose, { Schema } from 'mongoose';
export type Role = 'admin' | 'sales';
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
