import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startVisiblePolling } from '../lib/visiblePolling';

describe('startVisiblePolling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('skips hidden intervals and refreshes immediately when the tab becomes visible', () => {
    const refresh = vi.fn();
    const stop = startVisiblePolling(refresh, 5000);

    vi.advanceTimersByTime(5000);
    expect(refresh).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    vi.advanceTimersByTime(10000);
    expect(refresh).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refresh).toHaveBeenCalledTimes(2);

    stop();
    vi.advanceTimersByTime(5000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('does not start another refresh while the current one is pending', async () => {
    let finishRefresh!: () => void;
    const pending = new Promise<void>((resolve) => {
      finishRefresh = resolve;
    });
    const refresh = vi.fn(() => pending);
    const stop = startVisiblePolling(refresh, 1000);

    vi.advanceTimersByTime(1000);
    await Promise.resolve();
    vi.advanceTimersByTime(3000);
    expect(refresh).toHaveBeenCalledTimes(1);

    finishRefresh();
    await Promise.resolve();
    await Promise.resolve();
    vi.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(refresh).toHaveBeenCalledTimes(2);
    stop();
  });
});
