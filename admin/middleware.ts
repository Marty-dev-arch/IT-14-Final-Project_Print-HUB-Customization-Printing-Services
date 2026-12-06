const DEFAULT_ALLOWED_IPS = ['143.44.185.176'];

const ACCESS_DENIED_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>403 — Access denied</title>
  <style>
    * { box-sizing: border-box; }
    body { min-height: 100vh; margin: 0; padding: 24px; display: grid; place-items: center; background: #fff; color: #444; font-family: Arial, Helvetica, sans-serif; text-align: center; }
    main { width: min(100%, 920px); }
    .error-code { margin: 0; font-size: clamp(9rem, 25vw, 19rem); font-weight: 600; line-height: .95; letter-spacing: -.055em; }
    h1 { margin: clamp(2.5rem, 7vw, 5rem) 0 2rem; font-size: clamp(2.25rem, 5vw, 3.5rem); font-weight: 400; }
    p:last-child { margin: 0; color: #666; font-size: clamp(1rem, 2.4vw, 1.5rem); line-height: 1.5; }
  </style>
</head>
<body>
  <main>
    <p class="error-code">403</p>
    <h1>Access denied</h1>
    <p>This admin site is only available from an approved IP address.</p>
  </main>
</body>
</html>`;

function normalizeIp(value: string): string {
  const candidate = value.trim().toLowerCase();
  const ipv4 = candidate.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/)?.[1] ?? candidate;
  const octets = ipv4.split('.');
  if (octets.length === 4 && octets.every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255)) {
    return octets.map((octet) => String(Number(octet))).join('.');
  }
  if (candidate.includes(':')) {
    try {
      const hostname = new URL(`http://[${candidate}]/`).hostname;
      if (hostname.startsWith('[') && hostname.endsWith(']')) return hostname.slice(1, -1);
    } catch {
      // Invalid IP header: fail closed.
    }
  }
  return '';
}

function getAllowedIps(): Set<string> {
  const configuredIps = process.env.ADMIN_ALLOWED_IPS;
  const envIps = (configuredIps === undefined ? DEFAULT_ALLOWED_IPS : configuredIps.split(','))
    .map(normalizeIp)
    .filter(Boolean);
  return new Set(envIps);
}

function getClientIp(request: Request): string {
  // Vercel overwrites its platform client-IP header at the edge. Never trust
  // caller-supplied X-Forwarded-For or X-Real-IP headers for the allowlist.
  const platformForwardedFor = request.headers.get('x-vercel-forwarded-for');
  if (!platformForwardedFor) return '';
  return normalizeIp(platformForwardedFor.split(',')[0] ?? '');
}

export default function middleware(request: Request) {
  const clientIp = getClientIp(request);
  const allowed = getAllowedIps();

  if (!clientIp || !allowed.has(clientIp)) {
    return new Response(ACCESS_DENIED_HTML, {
      status: 403,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }

  return undefined;
}

export const config = {
  matcher: '/(.*)',
};
