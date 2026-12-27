import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { requiredEnv } from './config/env.js';
import { createAuth } from './middlewares/auth.js';
import { errorHandler } from './middlewares/error.js';
import { registerRoutes } from './routes/api.js';
const jwtSecret =
  process.env.NODE_ENV === 'test'
    ? process.env.JWT_SECRET || 'test-secret-that-is-long-enough'
    : requiredEnv('JWT_SECRET');
if (process.env.NODE_ENV !== 'test' && jwtSecret.length < 32)
  throw new Error('JWT_SECRET must be at least 32 characters');
const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true }));
registerRoutes(app, createAuth(jwtSecret), jwtSecret);
app.use(errorHandler);
export default app;
