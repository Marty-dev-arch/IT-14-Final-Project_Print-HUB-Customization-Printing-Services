/** Run recurring refreshes only while the page can be seen, catching up on return. */
export function startVisiblePolling(callback: () => void | Promise<unknown>, intervalMs: number) {
  let inFlight = false;
  const run = () => {
    if (document.visibilityState === 'hidden' || inFlight) return;
    inFlight = true;
    const finish = () => {
      inFlight = false;
    };
    try {
      const result = callback();
      if (result && typeof result.then === 'function') {
        void result.then(finish, finish);
      } else {
        finish();
      }
    } catch {
      finish();
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') run();
  };

  const interval = window.setInterval(run, intervalMs);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    window.clearInterval(interval);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
