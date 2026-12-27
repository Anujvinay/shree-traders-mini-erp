import mongoose from 'mongoose';
import { Product, StockLedger, Order } from '../models.js';
import { productInput, openingStockInput, searchQuery } from '../validators/index.js';
import type { ListQuery } from '../validators/index.js';
type ProductSort = 'name' | 'sku' | 'price' | 'stock' | 'createdAt';
type InventorySort = 'name' | 'sku' | 'stock';
export const listProducts = async (query: ListQuery<ProductSort>) => {
  const { page, limit, q, sortBy, sortOrder } = query;
  const filter = {
    active: true,
    ...searchQuery(q, ['name', 'sku']),
  };
  const [data, total] = await Promise.all([
    Product.find(filter)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: 1 })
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
export const listInventory = async (query: ListQuery<InventorySort>, lowStock: boolean) => {
  const { page, limit, q, sortBy, sortOrder } = query;
  const filter = {
    active: true,
    ...searchQuery(q, ['name', 'sku']),
  };
  if (lowStock) Object.assign(filter, { $expr: { $lte: ['$stock', '$reorderLevel'] } });
  const [data, total] = await Promise.all([
    Product.find(filter)
      .sort({
        [sortBy === 'name' || sortBy === 'sku' ? sortBy : 'stock']: sortOrder === 'asc' ? 1 : -1,
        _id: 1,
      })
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  return { data, total, page, limit };
};
export const ledger = async (productId: string, page: number, limit: number, reason?: string) => {
  const [result] = await StockLedger.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(productId) } },
    {
      $setWindowFields: {
        partitionBy: '$product',
        sortBy: { createdAt: 1, _id: 1 },
        output: {
          runningBalance: { $sum: '$change', window: { documents: ['unbounded', 'current'] } },
        },
      },
    },
    ...(reason ? [{ $match: { reason } }] : []),
    {
      $facet: {
        data: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        meta: [{ $count: 'total' }],
      },
    },
  ]);
  const rows = result?.data || [];
  await StockLedger.populate(rows, [
    { path: 'order', select: 'orderNumber' },
    { path: 'createdBy', select: 'name email' },
  ]);
  return {
    data: rows,
    total: result?.meta?.[0]?.total || 0,
    page,
    limit,
  };
};
