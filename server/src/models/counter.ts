import mongoose, { Schema } from 'mongoose';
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
