import 'dotenv/config';
import mongoose from 'mongoose';
import { requiredEnv } from './config/env.js';
import {
  Counter,
  Customer,
  Invoice,
  Order,
  OrderAudit,
  Product,
  StockLedger,
  User,
} from './models/index.js';

const uri = requiredEnv('MONGODB_URI');
const models = [Counter, Customer, Invoice, Order, OrderAudit, Product, StockLedger, User];

await mongoose.connect(uri, { autoIndex: false, serverSelectionTimeoutMS: 15000 });
try {
  const indexNames = await Promise.all(
    models.map(async (model) => ({
      collection: model.collection.name,
      indexes: await model.createIndexes(),
    })),
  );
  console.log(JSON.stringify({ database: mongoose.connection.name, indexes: indexNames }));
} finally {
  await mongoose.disconnect();
}
