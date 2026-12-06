const DEFAULT_ALLOWED_IPS = ['143.44.185.176'];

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
    return new Response('Access denied.', {
      status: 403,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  }

  return undefined;
}

export const config = {
  matcher: '/(.*)',
};
