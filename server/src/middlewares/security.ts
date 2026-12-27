import type { RequestHandler } from 'express';

const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const originGuard =
  (allowedOrigins: string[]): RequestHandler =>
  (req, res, next) => {
    const origin = req.get('origin');
    if (origin && !allowedOrigins.includes(origin))
      return res.status(403).json({ message: 'Untrusted request origin' });
    if (unsafeMethods.has(req.method) && !origin && process.env.NODE_ENV === 'production')
      return res.status(403).json({ message: 'Request origin is required' });
    if (unsafeMethods.has(req.method) && origin === 'null')
      return res.status(403).json({ message: 'Untrusted request origin' });
    next();
  };
