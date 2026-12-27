import { Customer, Order, Product } from '../models.js';
export const dashboard = async () => {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const [summary, statuses, topProducts, lowStock] = await Promise.all([
    Order.aggregate([
      { $match: { status: { $in: ['confirmed', 'invoiced'] }, confirmedAt: { $gte: start } } },
      { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { status: { $in: ['confirmed', 'invoiced'] }, confirmedAt: { $gte: start } } },
      { $unwind: '$lines' },
      { $group: { _id: '$lines.product', quantity: { $sum: '$lines.quantity' } } },
      { $sort: { quantity: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product' } },
      { $unwind: '$product' },
    ]),
    Product.find({ $expr: { $lte: ['$stock', '$reorderLevel'] } })
      .sort({ stock: 1 })
      .limit(20),
  ]);
  return {
    revenue: summary[0]?.revenue || 0,
    confirmedOrders: summary[0]?.count || 0,
    orderCounts: Object.fromEntries(
      statuses.map((item: { _id: string; count: number }) => [item._id, item.count]),
    ),
    topProducts,
    lowStock,
    products: await Product.countDocuments({ active: true }),
    customers: await Customer.countDocuments({ active: true }),
    orders: await Order.countDocuments(),
  };
};
