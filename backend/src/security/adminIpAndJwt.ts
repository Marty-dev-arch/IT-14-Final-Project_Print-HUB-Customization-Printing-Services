import crypto from 'node:crypto';
import { isIP } from 'node:net';
import type { NextFunction, Request, Response } from 'express';

const DEFAULT_ADMIN_IPS = ['143.44.185.176'];

function normalizeIp(value: string | undefined): string {
  if (!value) return '';
  const candidate = value.trim().toLowerCase();
  const ipv4Mapped = candidate.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/)?.[1];
  const address = ipv4Mapped ?? candidate;
  if (isIP(address) === 4) return address.split('.').map((octet) => String(Number(octet))).join('.');
  if (isIP(address) !== 6) return '';
  try {
    const hostname = new URL(`http://[${address}]/`).hostname;
    return hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : '';
  } catch {
    return '';
  }
}

function getAllowedAdminIps(): Set<string> {
  const configuredIps = process.env.ADMIN_ALLOWED_IPS;
  const allowed = (configuredIps === undefined ? DEFAULT_ADMIN_IPS : configuredIps.split(','))
    .map((ip) => normalizeIp(ip))
    .filter(Boolean);
  return new Set(allowed);
}

function getTrustedProxyIps(): Set<string> {
  return new Set((process.env.ADMIN_TRUSTED_PROXY_IPS ?? '')
    .split(',')
    .map((ip) => normalizeIp(ip))
    .filter(Boolean));
}

export function extractRequestIp(req: Request): string {
  if (process.env.VERCEL === '1') {
    // This Vercel-owned header is set at the platform edge. Do not fall back
    // to generic forwarding headers, which a client or proxy may spoof.
    const platformForwardedFor = req.get('x-vercel-forwarded-for');
    return normalizeIp(platformForwardedFor?.split(',')[0]);
  }

  const remoteAddress = normalizeIp(req.socket?.remoteAddress);
  if (!remoteAddress) return '';

  // For a self-hosted reverse proxy, trust X-Real-IP only when the immediate
  // socket peer is explicitly configured as trusted. The proxy must overwrite it.
  if (getTrustedProxyIps().has(remoteAddress)) {
    return normalizeIp(req.get('x-real-ip'));
  }
  return remoteAddress;
}

/** Blocks non-allowlisted IPs before any /api/admin route is handled. */
export function requireAllowedAdminIp(req: Request, res: Response, next: NextFunction) {
  const localDevelopment = process.env.NODE_ENV === 'development' && process.env.VERCEL !== '1';
  const localTests = process.env.NODE_ENV === 'test' && process.env.VERCEL !== '1';
  if (localDevelopment || localTests) {
    next();
    return;
  }
  const ip = extractRequestIp(req);
  if (!ip || !getAllowedAdminIps().has(ip)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(403).json({ error: 'Access denied.' });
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
