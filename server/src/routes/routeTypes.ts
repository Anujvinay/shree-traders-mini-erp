import type { RequestHandler } from 'express';

export type RouteDependencies = {
  auth: RequestHandler;
  secret: string;
  loginLimiter: RequestHandler;
};
