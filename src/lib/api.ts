const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const DEFAULT_REQUEST_TIMEOUT_MS = 30_000;

/** Build an API URL that uses the separate backend origin in production and
 * Vite's same-origin /api proxy during local development.
 */
export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export class ApiTransportError extends Error {
  constructor(readonly kind: 'network' | 'timeout', message: string) {
    super(message);
    this.name = 'ApiTransportError';
  }
}

/** Keep API calls from hanging indefinitely and replace browser-specific network errors with useful guidance. */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const callerSignal = init.signal;
  let timedOut = false;
  const abortFromCaller = () => controller.abort(callerSignal?.reason);
  if (callerSignal?.aborted) abortFromCaller();
  else callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, Math.max(1, timeoutMs));
  let streamOwnsCleanup = false;
  const cleanupRequest = () => {
    globalThis.clearTimeout(timeoutId);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  };

  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const responseBody = response.body;
    if (!responseBody) {
      cleanupRequest();
      return response;
    }

    // Keep the timeout active until JSON consumers finish reading without buffering a second copy of large responses.
    const reader = responseBody.getReader();
    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      cleanupRequest();
    };
    const stream = new ReadableStream<Uint8Array>({
      async pull(streamController) {
        try {
          const result = await reader.read();
          if (result.done) {
            streamController.close();
            cleanup();
          } else streamController.enqueue(result.value);
        } catch (error) {
          cleanup();
          if (callerSignal?.aborted) streamController.error(error);
          else if (timedOut) streamController.error(new ApiTransportError('timeout', 'This request is taking too long. Check your connection and try again.'));
          else streamController.error(new ApiTransportError('network', 'We couldn’t connect to the server. Check your connection and try again.'));
        }
      },
      async cancel(reason) {
        cleanup();
        await reader.cancel(reason).catch(() => undefined);
      },
    });
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    headers.delete('content-encoding');
    try {
      streamOwnsCleanup = true;
      return new Response(stream, { status: response.status, statusText: response.statusText, headers });
    } catch (error) {
      streamOwnsCleanup = false;
      cleanup();
      await reader.cancel(error).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    if (callerSignal?.aborted) throw error;
    if (timedOut) {
      throw new ApiTransportError('timeout', 'This request is taking too long. Check your connection and try again.');
    }
    throw new ApiTransportError('network', 'We couldn’t connect to the server. Check your connection and try again.');
  } finally {
    if (!streamOwnsCleanup) cleanupRequest();
  }
}
