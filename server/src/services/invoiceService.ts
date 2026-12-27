import mongoose from 'mongoose';
import { Customer, Invoice, Order, Product } from '../models.js';
import { SELLER_STATE_CODE } from '../models.js';
import { amountInWords, isOrderTransitionAllowed } from '../domain.js';
import { nextNumber } from './counterService.js';
import { searchQuery } from '../validators/index.js';
import type { ListQuery } from '../validators/index.js';
import { appendOrderAudit } from './orderAuditService.js';
import type { AuthUser } from '../types.js';
import type { OrderStatus } from './orderService.js';
export const createInvoice = async (id: string, actor: AuthUser) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const order = await Order.findOneAndUpdate(
        { _id: id, status: 'confirmed' },
        { $set: { status: 'invoiced' } },
        { returnDocument: 'before', session },
      );
      if (!order)
        throw Object.assign(new Error('Only confirmed orders can be invoiced'), { status: 409 });
      if (!isOrderTransitionAllowed(order.status, 'invoiced'))
        throw Object.assign(new Error('Only confirmed orders can be invoiced'), { status: 409 });
      const invoiceNumber = await nextNumber('invoice', 'INV', session);
      const tax = order.tax || 0;
      const interstate = order.placeOfSupply !== SELLER_STATE_CODE;
      const customer = await Customer.findById(order.customer).session(session);
      if (!customer) throw Object.assign(new Error('Customer not found'), { status: 409 });
      const products = await Product.find({
        _id: { $in: order.lines.map((line) => line.product) },
      }).session(session);
      const units = new Map(products.map((product) => [product.id, product.unit]));
      result = (
        await Invoice.create(
          [
            {
              invoiceNumber,
              order: order._id,
              subtotal: order.subtotal || 0,
              cgst: interstate ? 0 : Math.round((tax / 2) * 100) / 100,
              sgst: interstate
                ? 0
                : Math.round((tax - Math.round((tax / 2) * 100) / 100) * 100) / 100,
              igst: interstate ? tax : 0,
              total: order.total || 0,
              amountInWords: amountInWords(order.total || 0),
              seller: { name: 'Shree Traders', address: 'India', stateCode: SELLER_STATE_CODE },
              buyer: {
                name: customer.name,
                email: customer.email,
                phone: customer.phone,
                address: customer.address,
                gstin: customer.gstin,
                stateCode: customer.stateCode,
              },
              items: order.lines.map((line) => ({
                name: line.name,
                sku: line.sku,
                quantity: line.quantity,
                unit: units.get(line.product.toString()),
                unitPrice: line.unitPrice,
                gstRate: line.gstRate,
                taxable: line.taxable,
                tax: line.tax,
                total: line.total,
              })),
            },
          ],
          { session },
        )
      )[0];
      await appendOrderAudit({
        orderId: order.id,
        orderNumber: order.orderNumber ?? undefined,
        action: 'ORDER_INVOICED',
        actor,
        previousStatus: order.status as OrderStatus,
        resultingStatus: 'invoiced' as OrderStatus,
        session,
      });
    });
    return result;
  } finally {
    await session.endSession();
  }
};
type InvoiceSort = 'invoiceNumber' | 'invoiceDate' | 'total' | 'issuedAt';
export const listInvoices = async (query: ListQuery<InvoiceSort>) => {
  const { page, limit, q, sortBy, sortOrder } = query;
  const filter = searchQuery(q, ['invoiceNumber']);
  const [data, total] = await Promise.all([
    Invoice.find(filter)
      .populate({ path: 'order', select: 'orderNumber' })
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Invoice.countDocuments(filter),
  ]);
  return { data, total, page, limit };
};
export const getInvoice = (id: string) =>
  Invoice.findById(id).populate({ path: 'order', populate: { path: 'customer' } });
