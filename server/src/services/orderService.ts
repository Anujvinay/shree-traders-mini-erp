import mongoose from 'mongoose';
import { Customer, Order, Product, StockLedger } from '../models.js';
import {
  calculateLine,
  calculateTotals,
  deductStock,
  isOrderTransitionAllowed,
  restoreStock,
  restoresStockOnCancellation,
} from '../domain.js';
import type { orderInput } from '../validators/index.js';
import { searchQuery } from '../validators/index.js';
import type { ListQuery } from '../validators/index.js';
import { nextNumber } from './counterService.js';
export type OrderInput = typeof orderInput._output;
export type OrderStatus = 'draft' | 'confirmed' | 'invoiced' | 'cancelled';
export const buildOrderLines = async (input: OrderInput) => {
  const customer = await Customer.findOne({ _id: input.customer, active: true });
  if (!customer) throw Object.assign(new Error('Customer not found'), { status: 400 });
  const quantities = new Map<string, number>();
  for (const item of input.lines)
    quantities.set(item.product, (quantities.get(item.product) || 0) + item.quantity);
  const products = await Product.find({ _id: { $in: [...quantities.keys()] }, active: true });
  if (products.length !== quantities.size)
    throw Object.assign(new Error('One or more products are unavailable'), { status: 400 });
  const rawLines = products.map((product) => {
    const quantity = quantities.get(product.id)!;
    return {
      product: product._id,
      name: product.name,
      sku: product.sku,
      quantity,
      unitPrice: product.price,
      gstRate: product.gstRate,
      ...calculateLine(product.price, quantity, product.gstRate),
      discount: 0,
    };
  });
  return { customer, rawLines, totals: calculateTotals(rawLines, input.placeOfSupply) };
};
export const createOrder = async (input: OrderInput, userId: string) => {
  const { customer, rawLines, totals } = await buildOrderLines(input);
  return Order.create({
    customer: customer._id,
    lines: rawLines,
    placeOfSupply: input.placeOfSupply,
    shippingStateCode: customer.stateCode,
    status: 'draft',
    ...totals,
    createdBy: userId,
  });
};
type OrderSort = 'orderNumber' | 'createdAt' | 'total';
export const listOrders = async (query: ListQuery<OrderSort>, status?: OrderStatus) => {
  const { page, limit, q, sortBy, sortOrder } = query;
  const filter = {
    ...searchQuery(q, ['orderNumber']),
    ...(status ? { status } : {}),
  };
  const [data, total] = await Promise.all([
    Order.find(filter)
      .populate('customer', 'name phone')
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter),
  ]);
  return { data, total, page, limit };
};
export const getOrder = (id: string) => Order.findById(id).populate('customer');
export const editOrder = async (id: string, input: OrderInput) => {
  const existing = await Order.findById(id);
  if (!existing) throw Object.assign(new Error('Order not found'), { status: 404 });
  if (existing.status !== 'draft')
    throw Object.assign(new Error('Only draft orders can be edited'), { status: 409 });
  const { customer, rawLines, totals } = await buildOrderLines(input);
  const updated = await Order.findOneAndUpdate(
    { _id: id, status: 'draft' },
    {
      $set: {
        customer: customer._id,
        lines: rawLines,
        placeOfSupply: input.placeOfSupply,
        shippingStateCode: customer.stateCode,
        ...totals,
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw Object.assign(new Error('Only draft orders can be edited'), { status: 409 });
  return updated.populate('customer');
};
export const confirmOrder = async (id: string, userId: string) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const order = await Order.findOneAndUpdate(
        { _id: id, status: 'draft' },
        { $set: { status: 'confirmed', confirmedAt: new Date() } },
        { returnDocument: 'before', session },
      );
      if (!order)
        throw Object.assign(new Error('Order is not a draft or does not exist'), { status: 409 });
      if (!isOrderTransitionAllowed(order.status, 'confirmed'))
        throw Object.assign(new Error('Only draft orders can be confirmed'), { status: 409 });
      for (const line of order.lines) {
        const product = await Product.findOneAndUpdate(
          { _id: line.product, stock: { $gte: line.quantity }, active: true },
          { $inc: { stock: -line.quantity } },
          { returnDocument: 'before', session },
        );
        if (!product)
          throw Object.assign(new Error('Insufficient stock for ' + line.sku), { status: 409 });
        await StockLedger.create(
          [
            {
              product: product._id,
              change: -line.quantity,
              balance: deductStock(product.stock, line.quantity),
              reason: 'Order confirmed',
              order: order._id,
              createdBy: userId,
            },
          ],
          { session },
        );
      }
      const orderNumber = await nextNumber('order', 'SO', session);
      await Order.updateOne(
        { _id: order._id, status: 'confirmed' },
        { $set: { orderNumber } },
        { session },
      );
      result = await Order.findById(order._id).session(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};
export const cancelOrder = async (id: string, userId: string) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const order = await Order.findOneAndUpdate(
        { _id: id, status: { $in: ['draft', 'confirmed'] } },
        { $set: { status: 'cancelled' } },
        { returnDocument: 'before', session },
      );
      if (!order)
        throw Object.assign(new Error('Only draft or confirmed orders can be cancelled'), {
          status: 409,
        });
      if (!isOrderTransitionAllowed(order.status, 'cancelled'))
        throw Object.assign(new Error('Only draft or confirmed orders can be cancelled'), {
          status: 409,
        });
      if (restoresStockOnCancellation(order.status))
        for (const line of order.lines) {
          const product = await Product.findByIdAndUpdate(
            line.product,
            { $inc: { stock: line.quantity } },
            { returnDocument: 'before', session },
          );
          if (!product)
            throw Object.assign(new Error(`Product missing for ${line.sku}`), { status: 409 });
          await StockLedger.create(
            [
              {
                product: product._id,
                change: line.quantity,
                balance: restoreStock(product.stock, line.quantity),
                reason: 'Order cancelled',
                order: order._id,
                createdBy: userId,
              },
            ],
            { session },
          );
        }
      result = { ...order.toObject(), status: 'cancelled' };
    });
    return result;
  } finally {
    await session.endSession();
  }
};
