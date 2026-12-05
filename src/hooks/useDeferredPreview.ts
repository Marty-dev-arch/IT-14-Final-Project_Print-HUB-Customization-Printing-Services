import { useEffect, useState } from 'react';

export type DeferredPreviewStatus = 'idle' | 'loading' | 'ready' | 'error';

const PREVIEW_LOAD_TIMEOUT_MS = 20_000;

/** Warm preview code before activation, then mount the 3D scene on the next painted frame. */
export function useDeferredPreview(
  enabled: boolean,
  shouldPreload: boolean,
  loadPreviewModule: () => Promise<unknown>,
): DeferredPreviewStatus {
  const [status, setStatus] = useState<DeferredPreviewStatus>('idle');

  useEffect(() => {
    if (shouldPreload) void loadPreviewModule().catch(() => undefined);
  }, [loadPreviewModule, shouldPreload]);

  useEffect(() => {
    if (!enabled) {
      setStatus('idle');
      return;
    }

    let cancelled = false;
    let frame = 0;
    setStatus('loading');
    const timeout = window.setTimeout(() => {
      if (!cancelled) setStatus('error');
    }, PREVIEW_LOAD_TIMEOUT_MS);

    void loadPreviewModule()
      .then(() => {
        window.clearTimeout(timeout);
        frame = window.requestAnimationFrame(() => {
          if (!cancelled) setStatus('ready');
        });
      })
      .catch(() => {
        window.clearTimeout(timeout);
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [enabled, loadPreviewModule]);

  return enabled ? status : 'idle';
}
