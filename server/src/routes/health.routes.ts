import { Router } from 'express';
import mongoose from 'mongoose';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  return res
    .status(ready ? 200 : 503)
    .json({ ok: ready, database: ready ? 'ready' : 'unavailable' });
});
