import type { Response } from 'express';
import type { AuthRequest } from '../types.js';
import { idSchema, parsePage } from '../validators/index.js';
import { createInvoice, getInvoice, listInvoices } from '../services/invoiceService.js';
export const create = async (req: AuthRequest, res: Response) =>
  res.status(201).json(await createInvoice(idSchema.parse(req.params.id)));
export const list = async (req: AuthRequest, res: Response) => {
  const { page, limit, q } = parsePage(req);
  res.json(await listInvoices(page, limit, q));
};
export const detail = async (req: AuthRequest, res: Response) => {
  const invoice = await getInvoice(idSchema.parse(req.params.id));
  if (!invoice) return res.status(404).json({ message: 'Invoice not found' });
  res.json(invoice);
};
