import { randomUUID } from 'node:crypto';
import type { Request, RequestHandler } from 'express';

const requestIdPattern = /^[A-Za-z0-9._-]{1,64}$/;

export type CorrelatedRequest = Request & { requestId: string; externalRequestId?: string };

export const requestContext: RequestHandler = (req, res, next) => {
  const supplied = req.get('x-request-id');
  const externalRequestId = supplied && requestIdPattern.test(supplied) ? supplied : undefined;
  const requestId = randomUUID();
  (req as CorrelatedRequest).requestId = requestId;
  (req as CorrelatedRequest).externalRequestId = externalRequestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};
