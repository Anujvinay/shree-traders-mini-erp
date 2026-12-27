import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Product, Customer, StockLedger } from './models.js';
if (process.env.NODE_ENV === 'production')
  throw new Error('The development seed is disabled when NODE_ENV=production');
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is required');
const users = [
  ['Aarav Mehta', 'admin@shreetraders.in', 'Admin@123', 'admin'],
  ['Priya Shah', 'sales@shreetraders.in', 'Sales@123', 'sales'],
];
const customers = [
  [
    'Kaveri Home Supplies',
    'accounts@kaverihome.in',
    '9876543210',
    'Indiranagar, Bengaluru',
    '29ABCDE1234F1Z5',
    '29',
  ],
  [
    'Mangal Retail Mart',
    'purchase@mangalretail.in',
    '9820012345',
    'Andheri, Mumbai',
    '27AAACM1234A1Z5',
    '27',
  ],
  [
    'Shree Kirana Stores',
    'orders@shreekirana.in',
    '9811111111',
    'Bhopal, Madhya Pradesh',
    '',
    '23',
  ],
  [
    'Narmada Hospitality',
    'buying@narmadahospitality.in',
    '9822222222',
    'Indore, Madhya Pradesh',
    '23AABCN1234B1Z6',
    '23',
  ],
  [
    'Coastal General Store',
    'sales@coastalgeneral.in',
    '9833333333',
    'Kochi, Kerala',
    '32AAACC1234C1Z7',
    '32',
  ],
];
type SeedProduct = [string, string, number, number, number, number];
const products: SeedProduct[] = [
  ['Premium Basmati Rice 5kg', 'ST-RICE-5KG', 520, 5, 86, 20],
  ['Cold Pressed Groundnut Oil 1L', 'ST-OIL-1L', 185, 5, 42, 12],
  ['Stainless Steel Storage Set', 'ST-SS-SET', 1299, 18, 18, 5],
  ['Commercial Mixer Grinder', 'ST-MIX-750', 3499, 18, 7, 3],
  ['Aluminium Foil Roll', 'ST-FOIL-ROLL', 240, 12, 35, 8],
  ['Paper Carry Bags Pack', 'ST-PAPER-BAG', 160, 12, 9, 15],
  ['Glass Spice Jar Set', 'ST-SPICE-JAR', 599, 18, 22, 5],
  ['Plastic Storage Box', 'ST-BOX-25L', 450, 18, 16, 6],
  ['Cotton Kitchen Towel', 'ST-TOWEL-COT', 120, 5, 60, 10],
  ['Digital Weighing Scale', 'ST-SCALE-DIG', 899, 18, 4, 5],
];
await mongoose.connect(uri);
for (const user of users)
  await User.updateOne(
    { email: user[1] },
    {
      $setOnInsert: {
        name: user[0],
        email: user[1],
        passwordHash: await bcrypt.hash(user[2], 12),
        role: user[3],
      },
    },
    { upsert: true },
  );
for (const c of customers)
  await Customer.updateOne(
    { phone: c[2] },
    {
      $setOnInsert: {
        name: c[0],
        email: c[1],
        phone: c[2],
        address: c[3],
        ...(c[4] ? { gstin: c[4] } : {}),
        stateCode: c[5],
      },
    },
    { upsert: true },
  );
for (const p of products) {
  const existing = await Product.findOne({ sku: p[1] });
  const product =
    existing ||
    (await Product.create({
      name: p[0],
      sku: p[1],
      price: p[2],
      gstRate: p[3],
      stock: p[4],
      reorderLevel: p[5],
    }));
  if (product.stock > 0)
    await StockLedger.updateOne(
      { product: product._id, reason: 'Opening stock' },
      {
        $setOnInsert: {
          product: product._id,
          change: product.stock,
          balance: product.stock,
          reason: 'Opening stock',
        },
      },
      { upsert: true },
    );
}
console.log('Seed complete');
await mongoose.disconnect();
