import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import { createStore } from './db/store.js';
import type { BackendStore } from './db/types.js';
import { createAdminAuthRouter } from './routes/adminAuth.js';
import { createAdminOpsRouter } from './routes/adminOps.js';
import { createPublicRouter } from './routes/public.js';
import { securityHeadersMiddleware } from './security/headers.js';

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function createApp(customStore?: BackendStore, app: Express = express()): Express {
  const store = customStore ?? createStore();

  const configuredOrigins = [
    process.env.PUBLIC_ORIGIN?.trim() || 'http://localhost:5173',
    process.env.ADMIN_ORIGIN?.trim() || 'http://localhost:5174',
    process.env.CORS_ALLOWED_ORIGINS?.trim() || '',
  ].flatMap((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean));
  const allowedOrigins = new Set([
    ...configuredOrigins.map(normalizeOrigin).filter((origin): origin is string => Boolean(origin)),
    // Local frontend development may call a production API while the backend
    // has production PUBLIC_ORIGIN/ADMIN_ORIGIN values configured.
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'https://rj-print-hub.vercel.app',
    'https://rj-print-hub-customer.vercel.app',
    'https://rj-print-hub-admin-xi.vercel.app',
    'https://rj-print-hub-admin.vercel.app',
    'https://rjhubprinting.com',
    'https://admin.rjhubprinting.com',
  ]);

  app.disable('x-powered-by');
  // Express uses these validators to return 304 responses when an admin
  // browser revalidates an unchanged JSON response.
  app.set('etag', 'weak');
  app.use(securityHeadersMiddleware);
  app.use(
    cors({
      origin(origin, cb) {
        const normalizedOrigin = origin ? normalizeOrigin(origin) : null;
        if (!origin || (normalizedOrigin && allowedOrigins.has(normalizedOrigin))) {
          cb(null, true);
        } else {
          cb(new Error('Origin not permitted by CORS.'));
        }
      },
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '8mb' }));

  app.use('/api', createPublicRouter(store));
  app.use('/api/admin/auth', createAdminAuthRouter(store));
  app.use('/api/admin', createAdminOpsRouter(store));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[backend] Request failed', {
      name: err.name,
      message: err.message,
      stack: err.stack,
    });
    const requestError = err as Error & { type?: string; status?: number };
    if (requestError.type === 'entity.too.large' || requestError.status === 413) {
      res.status(413).json({ error: 'The uploaded file is too large to send. Please choose a smaller file and try again.' });
      return;
    }
    if (requestError.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'The request could not be read. Please review the form and try again.' });
      return;
    }
    if (err.message.includes('CORS')) {
      res.status(403).json({ error: 'CORS policy rejected request origin.' });
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
