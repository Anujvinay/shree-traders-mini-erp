import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { allowedOrigins, requiredEnv } from './config/env.js';
import { createAuth } from './middlewares/auth.js';
import { errorHandler } from './middlewares/error.js';
import { originGuard } from './middlewares/security.js';
import { registerRoutes } from './routes/index.js';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from './openapi.js';
import { swaggerEnabled } from './config/env.js';
import { pinoHttp } from 'pino-http';
import type { Request, Response } from 'express';
import { logger } from './config/logger.js';
import { requestContext, type CorrelatedRequest } from './middlewares/requestContext.js';
const jwtSecret =
  process.env.NODE_ENV === 'test'
    ? process.env.JWT_SECRET || 'test-secret-that-is-long-enough'
    : requiredEnv('JWT_SECRET');
if (process.env.NODE_ENV !== 'test' && jwtSecret.length < 32)
  throw new Error('JWT_SECRET must be at least 32 characters');
const app = express();
app.use(requestContext);
app.use(
  pinoHttp<Request, Response>({
    logger,
    customProps: (req) => {
      const correlated = req as CorrelatedRequest;
      return {
        requestId: correlated.requestId,
        ...(correlated.externalRequestId
          ? { externalRequestId: correlated.externalRequestId }
          : {}),
        route: req.route?.path || req.path,
      };
    },
    serializers: {
      req: (req) => ({ method: req.method, path: req.originalUrl?.split('?')[0] }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  }),
);
app.use(helmet());
const origins = allowedOrigins();
app.use(
  cors({
    origin: (origin, callback) => callback(null, !origin || origins.includes(origin)),
    credentials: true,
  }),
);
app.use(originGuard(origins));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true }));
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  message: { message: 'Too many login attempts. Try again later.' },
});
registerRoutes(app, createAuth(jwtSecret), jwtSecret, loginLimiter);
if (swaggerEnabled()) {
  app.get('/api/openapi.json', (_req, res) => res.json(openApiDocument));
  app.use(
    '/api/docs',
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
    }),
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, { explorer: false }),
  );
}
app.use('/api', (_req, res) => res.status(404).json({ message: 'API route not found' }));
app.use(errorHandler);
export default app;
