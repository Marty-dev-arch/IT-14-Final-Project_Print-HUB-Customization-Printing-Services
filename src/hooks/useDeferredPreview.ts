import { useEffect, useState } from 'react';

/** Delay heavier interactive preview code until after the page has painted. */
export function useDeferredPreview(enabled: boolean): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    if (!enabled) return;

    const timer = window.setTimeout(() => setReady(true), 350);
    return () => window.clearTimeout(timer);
  }, [enabled]);

  return enabled && ready;
}
