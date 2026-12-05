const DEFAULT_ALLOWED_IPS = ['143.44.185.30', '127.0.0.1', '::1'];

function getAllowedIps(): Set<string> {
  const envIps = (process.env.ADMIN_ALLOWED_IPS ?? '')
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_IPS, ...envIps]);
}

function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() ?? '';
  }
  return request.headers.get('x-real-ip')?.trim() ?? '';
}

const NOT_FOUND_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>404 — Page not found</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F5FAFC;font-family:Inter,system-ui,-apple-system,sans-serif;color:#0F172A;padding:24px}
    .card{max-width:440px;width:100%;text-align:center;background:#fff;border:1px solid #DCE8ED;border-radius:24px;padding:40px 28px;box-shadow:0 16px 40px rgba(7,153,191,0.08)}
    .code{display:inline-block;background:#E4F8FC;color:#0799bf;font-weight:700;font-size:13px;padding:6px 14px;border-radius:999px}
    h1{margin:16px 0 8px;font-size:28px;font-weight:700;letter-spacing:-0.02em}
    p{margin:0;color:#64748B;font-size:15px;line-height:1.6}
  </style>
</head>
<body>
  <main class="card">
    <span class="code">404</span>
    <h1>Page not found</h1>
    <p>The page you are looking for does not exist or is unavailable from this device.</p>
  </main>
</body>
</html>`;

export default function middleware(request: Request) {
  const clientIp = getClientIp(request);
  const allowed = getAllowedIps();

  if (!clientIp || !allowed.has(clientIp)) {
    return new Response(NOT_FOUND_HTML, {
      status: 404,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }

  return undefined;
}

export const config = {
  matcher: '/(.*)',
};
