import type { Request } from 'express';
import type { Role } from './models.js';
export type AuthUser = { id: string; name: string; email: string; role: Role };
export type AuthRequest = Request & { user?: AuthUser };
export type HttpErrorLike = Error & { status?: number };
