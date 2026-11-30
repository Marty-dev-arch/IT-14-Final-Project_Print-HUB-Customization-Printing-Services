// Production calls go through the admin site's same-origin Vercel rewrite so
// browser session cookies are first-party. Vite's dev server still uses the
// configured backend URL when one is provided.
const BASE_URL = (import.meta.env.PROD ? '' : import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

function readCookie(name: string): string {
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return '';
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(status: number, message: string, data: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = readCookie('rjhub_csrf');
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof parsed.error === 'string' ? parsed.error : `Request failed (${res.status})`,
      parsed,
    );
  }
  return parsed as T;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export let SERVICE_NAMES: Record<string, string> = {
  lamination: 'Lamination',
  'souvenir-making': 'Acrylic Medal - Customize',
  'document-printing': 'Document Print',
  'sintra-board': 'A4 Stand Sintra Board',
  'laser-engraving': 'Engraving Laser - Customize',
  'mug-customization': 'Quaff Mug - Customize',
  'custom-keychains': 'Keychain - Customize',
  'a4-calendar': 'A4 Calendar',
  'refrigerator-magnets': 'Acrylic Magnet & Ordinary Magnet',
  'sticker-printing': 'Sticker - Customize',
  'id-picture-printing': 'ID Picture',
  'customized-printing-services': 'Sintra Plaque - Customize',
  'photo-copy': 'Photo Copy',
  'document-photo-scan': 'Document or Photo Scan',
  't-shirt-logo-printing': 'T-Shirt Logo Print',
  'General Inquiry': 'General Inquiry',
};

export async function loadServiceNames(): Promise<void> {
  try {
    const response = await fetch(`${BASE_URL}/api/service-overrides`, { credentials: 'include' });
    if (!response.ok) return;
    const payload = (await response.json()) as {
      overrides?: Array<{ id: string; serviceName: string }>;
    };
    SERVICE_NAMES = {
      ...SERVICE_NAMES,
      ...Object.fromEntries((payload.overrides ?? []).map((service) => [service.id, service.serviceName])),
    };
  } catch {
    // Keep the built-in service names if the API is offline.
  }
}
