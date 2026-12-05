import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

const DEFAULT_ADMIN_IPS = ['143.44.185.30', '127.0.0.1', '::1', '::ffff:127.0.0.1'];

function getAllowedAdminIps(): Set<string> {
  const extra = (process.env.ADMIN_ALLOWED_IPS ?? '')
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ADMIN_IPS, ...extra]);
}

export function extractRequestIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() ?? '';
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].split(',')[0]?.trim() ?? '';
  }
  return req.ip || req.socket?.remoteAddress || '';
}

/** Blocks non-allowlisted IPs on /api/admin/* with 404 Not Found in production. */
export function requireAllowedAdminIp(req: Request, res: Response, next: NextFunction) {
  if (process.env.NODE_ENV !== 'production') {
    next();
    return;
  }
  const ip = extractRequestIp(req);
  if (!ip || !getAllowedAdminIps().has(ip)) {
    res.status(404).json({ error: 'Not found' });
    return;
  }
  next();
}

function getJwtSecret(): string {
  return process.env.ADMIN_JWT_SECRET?.trim() || process.env.SESSION_SECRET?.trim() || 'dev-admin-jwt-secret';
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

export function signAdminJwt(payload: Record<string, unknown>, ttlSeconds = 60 * 60 * 8): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = base64UrlEncode(JSON.stringify({ ...payload, exp }));
  const sig = crypto.createHmac('sha256', getJwtSecret()).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function verifyAdminJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  if (!header || !body || !sig) return null;
  const expected = crypto.createHmac('sha256', getJwtSecret()).update(`${header}.${body}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}
