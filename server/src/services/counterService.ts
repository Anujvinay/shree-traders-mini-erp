import type mongoose from 'mongoose';
import { Counter } from '../models.js';
export const nextNumber = async (name: string, prefix: string, session: mongoose.ClientSession) => {
  const year = new Date().getFullYear();
  const counter = await Counter.findOneAndUpdate(
    { name, year },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, session },
  );
  return `${prefix}-${year}-${String(counter.value).padStart(4, '0')}`;
};
