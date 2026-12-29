import type { NextFunction, Request, Response } from 'express';
import { getUserBySessionToken, type AuthUser, type UserRole } from './service.ts';

export const SESSION_COOKIE_NAME = 'echoroom_session';

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser | null;
      sessionToken?: string | null;
    }
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function setSessionCookie(res: Response, rawToken: string, expiresAt: Date): void {
  const isProd = process.env.NODE_ENV === 'production';
  const maxAge = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function attachAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME] || null;
  req.sessionToken = rawToken;
  req.authUser = rawToken ? await getUserBySessionToken(rawToken) : null;
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }
    next();
  };
}

/**
 * CSRF protection for cookie-authenticated state-changing requests.
 * Checks Origin header against Host / ALLOWED_ORIGIN when present.
 */
export function verifyCsrfOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (!origin) {
    // Non-browser API clients (curl, server tests) without Origin header
    next();
    return;
  }
  const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim();
  const host = req.headers.host;
  try {
    const parsedOrigin = new URL(origin);
    if (allowedOrigin && origin === allowedOrigin) {
      next();
      return;
    }
    if (host && parsedOrigin.host === host) {
      next();
      return;
    }
  } catch {
    // invalid origin URL falls through to reject
  }
  res.status(403).json({ error: 'Cross-site request blocked (CSRF protection)' });
}
