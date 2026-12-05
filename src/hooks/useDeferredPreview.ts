import { useEffect, useState } from 'react';

/** Warm preview code before activation, then mount the 3D scene on the next painted frame. */
export function useDeferredPreview(
  enabled: boolean,
  shouldPreload: boolean,
  loadPreviewModule: () => Promise<unknown>,
): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (shouldPreload) void loadPreviewModule().catch(() => undefined);
  }, [loadPreviewModule, shouldPreload]);

  useEffect(() => {
    setReady(false);
    if (!enabled) return;

    let cancelled = false;
    let frame = 0;
    void loadPreviewModule()
      .then(() => {
        frame = window.requestAnimationFrame(() => {
          if (!cancelled) setReady(true);
        });
      })
      .catch(() => {
        if (!cancelled) setReady(false);
      });

    return () => {
      cancelled = true;
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [enabled, loadPreviewModule]);

  return enabled && ready;
}
