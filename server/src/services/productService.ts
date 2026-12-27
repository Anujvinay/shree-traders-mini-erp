import mongoose from 'mongoose';
import { Product, StockLedger, Order } from '../models.js';
import { productInput, openingStockInput } from '../validators/index.js';
export const listProducts = async (page: number, limit: number, q: string) => {
  const filter = {
    active: true,
    ...(q
      ? { $or: [{ name: { $regex: q, $options: 'i' } }, { sku: { $regex: q, $options: 'i' } }] }
      : {}),
  };
  const [data, total] = await Promise.all([
    Product.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  return { data, total, page, limit };
};
export const getProduct = (id: string) => Product.findById(id);
export const createProduct = async (body: unknown, userId: string) => {
  const input = productInput.parse(body);
  const openingStock = openingStockInput.parse(body).openingStock;
  const session = await mongoose.startSession();
  try {
    let product;
    await session.withTransaction(async () => {
      product = (await Product.create([{ ...input, stock: openingStock }], { session }))[0];
      if (openingStock > 0)
        await StockLedger.create(
          [
            {
              product: product._id,
              change: openingStock,
              balance: openingStock,
              reason: 'Opening stock',
              createdBy: userId,
            },
          ],
          { session },
        );
    });
    return product;
  } finally {
    await session.endSession();
  }
};
export const updateProduct = async (id: string, body: unknown) => {
  if (typeof body === 'object' && body !== null && ('stock' in body || 'openingStock' in body))
    throw Object.assign(new Error('Stock can only change through inventory movements'), {
      status: 400,
    });
  const result = await Product.findByIdAndUpdate(id, productInput.partial().parse(body), {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!result) throw Object.assign(new Error('Product not found'), { status: 404 });
  return result;
};
export const deactivateProduct = async (id: string) => {
  if (await Order.exists({ 'lines.product': id }))
    throw Object.assign(new Error('Product has historical orders and cannot be deleted'), {
      status: 409,
    });
  const result = await Product.findByIdAndUpdate(
    id,
    { active: false },
    { returnDocument: 'after' },
  );
  if (!result) throw Object.assign(new Error('Product not found'), { status: 404 });
  return { message: 'Product deactivated' };
};
export const listInventory = async (page: number, limit: number, q: string, lowStock: boolean) => {
  const filter = {
    active: true,
    ...(q
      ? { $or: [{ name: { $regex: q, $options: 'i' } }, { sku: { $regex: q, $options: 'i' } }] }
      : {}),
  };
  if (lowStock) Object.assign(filter, { $expr: { $lte: ['$stock', '$reorderLevel'] } });
  const [data, total] = await Promise.all([
    Product.find(filter)
      .sort({ stock: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  return { data, total, page, limit };
};
export const ledger = async (productId: string, page: number, limit: number, reason?: string) => {
  const entries = await StockLedger.find({ product: productId })
    .sort({ createdAt: 1, _id: 1 })
    .populate('order', 'orderNumber')
    .populate('createdBy', 'name email');
  let balance = 0;
  const rows = entries.map((entry) => ({
    ...entry.toObject(),
    runningBalance: (balance += entry.change),
  }));
  const filtered = reason ? rows.filter((entry) => entry.reason === reason) : rows;
  return {
    data: filtered.slice((page - 1) * limit, page * limit),
    total: filtered.length,
    page,
    limit,
  };
};
