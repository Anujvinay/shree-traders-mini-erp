import { Customer, Order } from '../models.js';
import { validateCustomer, customerUpdateInput, searchQuery } from '../validators/index.js';
import type { ListQuery } from '../validators/index.js';
type CustomerSort = 'name' | 'createdAt';
export const listCustomers = async (query: ListQuery<CustomerSort>) => {
  const { page, limit, q, sortBy, sortOrder } = query;
  const filter = {
    active: true,
    ...searchQuery(q, ['name', 'phone']),
  };
  const [data, total] = await Promise.all([
    Customer.find(filter)
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Customer.countDocuments(filter),
  ]);
  return { data, total, page, limit };
};
export const getCustomer = (id: string) => Customer.findById(id);
export const createCustomer = (body: unknown) => Customer.create(validateCustomer(body));
export const updateCustomer = async (id: string, body: unknown) => {
  if (
    typeof body !== 'object' ||
    body === null ||
    Object.prototype.hasOwnProperty.call(body, 'active')
  )
    throw Object.assign(new Error('Only Admin can change customer activation'), { status: 403 });
  const current = await Customer.findById(id);
  if (!current) throw Object.assign(new Error('Customer not found'), { status: 404 });
  const data = customerUpdateInput.parse(body);
  return Customer.findByIdAndUpdate(id, validateCustomer({ ...current.toObject(), ...data }), {
    returnDocument: 'after',
    runValidators: true,
  });
};
export const deactivateCustomer = async (id: string) => {
  if (await Order.exists({ customer: id }))
    throw Object.assign(new Error('Customer has historical orders and cannot be deleted'), {
      status: 409,
    });
  const result = await Customer.findByIdAndUpdate(
    id,
    { active: false },
    { returnDocument: 'after' },
  );
  if (!result) throw Object.assign(new Error('Customer not found'), { status: 404 });
  return { message: 'Customer deactivated' };
};
