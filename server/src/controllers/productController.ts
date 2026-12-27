import type { Response } from 'express';
import type { AuthRequest } from '../types.js';
import { idSchema, parsePage } from '../validators/index.js';
import {
  createProduct,
  deactivateProduct,
  getProduct,
  listInventory,
  listProducts,
  updateProduct,
  ledger,
} from '../services/productService.js';
export const list = async (req: AuthRequest, res: Response) => {
  const { page, limit, q } = parsePage(req);
  res.json(await listProducts(page, limit, q));
};
export const detail = async (req: AuthRequest, res: Response) => {
  const result = await getProduct(idSchema.parse(req.params.id));
  if (!result) return res.status(404).json({ message: 'Product not found' });
  res.json(result);
};
export const create = async (req: AuthRequest, res: Response) =>
  res.status(201).json(await createProduct(req.body as unknown, req.user!.id));
export const update = async (req: AuthRequest, res: Response) =>
  res.json(await updateProduct(idSchema.parse(req.params.id), req.body as unknown));
export const deactivate = async (req: AuthRequest, res: Response) =>
  res.json(await deactivateProduct(idSchema.parse(req.params.id)));
export const inventory = async (req: AuthRequest, res: Response) => {
  const { page, limit, q } = parsePage(req);
  res.json(await listInventory(page, limit, q, req.query.lowStock === 'true'));
};
export const stockLedger = async (req: AuthRequest, res: Response) => {
  const { page, limit } = parsePage(req);
  const reason = typeof req.query.reason === 'string' ? req.query.reason : undefined;
  res.json(await ledger(idSchema.parse(req.params.productId), page, limit, reason));
};
