import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiRequest,
  clearAdminApiCache,
  getCachedApiResponse,
  prefetchAdminPageData,
} from '../../admin/src/lib/api';

function jsonResponse(payload: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(payload),
  } as Response;
}

describe('admin page data cache', () => {
  beforeEach(() => {
    clearAdminApiCache();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    clearAdminApiCache();
    vi.unstubAllGlobals();
  });

  it('keeps successful list responses available while refreshing them', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(jsonResponse({ inquiries: [{ id: 'request-1' }] }));
    const path = '/api/admin/inquiries?folder=order-requests&status=All';

    await apiRequest(path);
    expect(getCachedApiResponse(path)).toEqual({ inquiries: [{ id: 'request-1' }] });

    await apiRequest(path);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getCachedApiResponse(path)).toEqual({ inquiries: [{ id: 'request-1' }] });
  });

  it('shares concurrent reads and does not cache large per-request details', async () => {
    let release!: (response: Response) => void;
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockImplementation(() => new Promise((resolve) => { release = resolve; }));
    const path = '/api/admin/inquiries/8a151b15-7f7c-4ab1-bc1b-4262f9d21f93';

    const first = apiRequest(path);
    const second = apiRequest(path);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    release(jsonResponse({ inquiry: { id: '8a151b15-7f7c-4ab1-bc1b-4262f9d21f93', responses: [{ imageDataUrl: 'data:image/png;base64,large' }] } }));
    await Promise.all([first, second]);
    expect(getCachedApiResponse(path)).toBeUndefined();
  });

  it('invalidates matching cached lists after a successful change', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(jsonResponse({ inquiries: [] }));
    const listPath = '/api/admin/inquiries?folder=order-requests&status=All';
    await apiRequest(listPath);
    expect(getCachedApiResponse(listPath)).toBeDefined();

    await apiRequest('/api/admin/inquiries/8a151b15-7f7c-4ab1-bc1b-4262f9d21f93/status', {
      method: 'PATCH',
      body: { status: 'Completed' },
    });
    expect(getCachedApiResponse(listPath)).toBeUndefined();
  });

  it('preloads the six admin sidebar pages on hover or keyboard focus', () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(jsonResponse({}));
    for (const path of ['/dashboard', '/order-request', '/messages', '/clients', '/services-setup', '/users']) {
      prefetchAdminPageData(path, true);
    }
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
});
