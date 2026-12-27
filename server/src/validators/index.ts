import type { Request } from 'express';
import { z } from 'zod';
import { stateCodeSchema, escapeRegex, gstinSchema } from '../domain.js';
export const idSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  q: z.string().max(100).default(''),
});
export const parsePage = (req: Request) => pageSchema.parse(req.query);
const sortOrderSchema = z.enum(['asc', 'desc']);
export type SortOrder = z.infer<typeof sortOrderSchema>;
export type ListQuery<T extends string> = {
  page: number;
  limit: number;
  q: string;
  sortBy: T;
  sortOrder: SortOrder;
};
export const parseList = <T extends string>(
  req: Request,
  allowed: readonly T[],
  defaultSortBy: T,
  defaultSortOrder: SortOrder,
): ListQuery<T> => {
  const parsed = pageSchema
    .extend({ sortBy: z.string().optional(), sortOrder: sortOrderSchema.optional() })
    .parse(req.query);
  const sortBy = parsed.sortBy || defaultSortBy;
  if (!allowed.includes(sortBy as T))
    throw Object.assign(new Error(`Unsupported sort field: ${parsed.sortBy}`), { status: 400 });
  return {
    page: parsed.page,
    limit: parsed.limit,
    q: parsed.q,
    sortBy: sortBy as T,
    sortOrder: parsed.sortOrder || defaultSortOrder,
  };
};
export const searchQuery = (q: string, fields: string[]) =>
  q ? { $or: fields.map((field) => ({ [field]: { $regex: escapeRegex(q), $options: 'i' } })) } : {};
export const customerInput = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().trim().min(7).max(20),
  address: z.string().max(500).default(''),
  stateCode: z.string().regex(stateCodeSchema),
  gstin: z
    .string()
    .trim()
    .refine((value) => !value || gstinSchema.test(value), 'Invalid GSTIN')
    .transform((value) => value || undefined)
    .optional(),
});
export const customerUpdateInput = customerInput.partial();
export const productInput = z.object({
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().min(1).max(40),
  description: z.string().max(1000).optional(),
  unit: z.enum(['Pcs', 'Kg', 'Box']).default('Pcs'),
  price: z.number().nonnegative(),
  gstRate: z.union([z.literal(0), z.literal(5), z.literal(12), z.literal(18), z.literal(28)]),
  reorderLevel: z.number().int().nonnegative(),
  active: z.boolean().optional(),
});
export const openingStockInput = z.object({
  openingStock: z.number().int().nonnegative().default(0),
});
export const orderInput = z.object({
  customer: idSchema,
  placeOfSupply: z.string().regex(stateCodeSchema),
  lines: z
    .array(z.object({ product: idSchema, quantity: z.number().int().positive() }))
    .min(1)
    .max(100),
});
export const validateCustomer = (body: unknown) => {
  const data = customerInput.parse(body);
  if (data.gstin && data.gstin.slice(0, 2) !== data.stateCode)
    throw Object.assign(new Error('GSTIN state prefix must match customer state code'), {
      status: 400,
    });
  return data;
};
