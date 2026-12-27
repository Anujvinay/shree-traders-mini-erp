import type { Request, Response, NextFunction } from 'express';
type ErrorDetails = {
  name?: string;
  code?: number;
  status?: number;
  message?: string;
  issues?: unknown;
};
export const errorHandler = (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  void _next;
  const err: ErrorDetails =
    error instanceof Error
      ? Object.assign({ message: error.message, name: error.name }, error)
      : typeof error === 'object' && error !== null
        ? (error as ErrorDetails)
        : {};
  const status =
    err.name === 'ZodError' || err.name === 'ValidationError' || err.name === 'CastError'
      ? 400
      : err.code === 11000
        ? 409
        : err.status || 500;
  const message =
    status === 500
      ? 'Internal server error'
      : err.code === 11000
        ? 'A record with the same unique value already exists'
        : err.message || 'Request failed';
  res.status(status).json({ message, issues: status === 400 ? err.issues : undefined });
};
