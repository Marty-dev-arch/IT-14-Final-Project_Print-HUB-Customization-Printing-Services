import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../createApp.js';
import { LocalFileStore } from '../db/store.js';

const ENV_KEYS = ['NODE_ENV', 'VERCEL', 'ADMIN_ALLOWED_IPS', 'ADMIN_TRUSTED_PROXY_IPS'] as const;
const previousEnv = new Map<string, string | undefined>();

describe('admin IP allowlist', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    for (const key of ENV_KEYS) previousEnv.set(key, process.env[key]);
    process.env.NODE_ENV = 'production';
    process.env.VERCEL = '1';
    process.env.ADMIN_ALLOWED_IPS = '143.44.185.176';
    delete process.env.ADMIN_TRUSTED_PROXY_IPS;
    app = createApp(new LocalFileStore(null));
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = previousEnv.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    previousEnv.clear();
  });

  it('denies an unlisted Vercel client and ignores caller-supplied forwarding headers', async () => {
    const response = await request(app)
      .get('/api/admin/dashboard')
      .set('x-vercel-forwarded-for', '198.51.100.20')
      .set('x-forwarded-for', '143.44.185.176')
      .set('x-real-ip', '143.44.185.176');

    expect(response.status).toBe(403);
    expect(response.body.error).toBe('Access denied.');
    expect(response.headers['cache-control']).toBe('no-store');

    const preflight = await request(app)
      .options('/api/admin/auth/login')
      .set('origin', 'https://rj-print-hub-admin.vercel.app')
      .set('access-control-request-method', 'POST')
      .set('x-vercel-forwarded-for', '198.51.100.20');
    expect(preflight.status).toBe(403);
    expect(preflight.body.error).toBe('Access denied.');
  });

  it('allows the configured IP to reach normal sign-in checks without bypassing authentication', async () => {
    const response = await request(app)
      .get('/api/admin/dashboard')
      .set('x-vercel-forwarded-for', '143.44.185.176');

    expect(response.status).toBe(401);
  });

  it('keeps public customer APIs accessible to non-allowlisted IPs', async () => {
    const response = await request(app)
      .get('/api/services')
      .set('x-vercel-forwarded-for', '198.51.100.20');

    expect(response.status).toBe(200);
  });

  it('uses the configured IP list so an address can be changed without code edits', async () => {
    process.env.ADMIN_ALLOWED_IPS = '198.51.100.20';

    const newAddress = await request(app)
      .get('/api/admin/dashboard')
      .set('x-vercel-forwarded-for', '198.51.100.20');
    const oldAddress = await request(app)
      .get('/api/admin/dashboard')
      .set('x-vercel-forwarded-for', '143.44.185.176');

    expect(newAddress.status).toBe(401);
    expect(oldAddress.status).toBe(403);
  });

  it('trusts X-Real-IP only when a self-hosted immediate proxy is explicitly configured', async () => {
    process.env.VERCEL = '';
    process.env.ADMIN_TRUSTED_PROXY_IPS = '127.0.0.1';

    const trustedProxy = await request(app)
      .get('/api/admin/dashboard')
      .set('x-real-ip', '143.44.185.176')
      .set('x-forwarded-for', '198.51.100.20');
    const untrustedHeader = await request(app)
      .get('/api/admin/dashboard')
      .set('x-forwarded-for', '143.44.185.176');

    expect(trustedProxy.status).toBe(401);
    expect(untrustedHeader.status).toBe(403);
  });
});
