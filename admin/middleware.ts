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

export default function middleware(request: Request) {
  const clientIp = getClientIp(request);
  const allowed = getAllowedIps();

  if (!clientIp || !allowed.has(clientIp)) {
    return new Response('404 Not Found', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  return undefined;
}

export const config = {
  matcher: '/(.*)',
};
