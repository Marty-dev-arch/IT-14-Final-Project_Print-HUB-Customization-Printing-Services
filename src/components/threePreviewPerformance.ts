import type { DirectionalLight, WebGLRenderer } from 'three';

interface IdleWindow {
  requestIdleCallback?: (
    callback: (deadline: { didTimeout: boolean; timeRemaining: () => number }) => void,
    options?: { timeout: number },
  ) => number;
  cancelIdleCallback?: (handle: number) => void;
}

/** Start with a lighter canvas resolution, then restore the preview's normal sharpness. */
export function getInitialPreviewPixelRatio(maxPixelRatio: number) {
  const mobileCap = window.matchMedia('(max-width: 767px)').matches ? 1.2 : 1.5;
  return Math.min(window.devicePixelRatio || 1, maxPixelRatio, mobileCap);
}

export function refinePreviewQualityWhenIdle(
  renderer: WebGLRenderer,
  keyLight: DirectionalLight,
  maxPixelRatio: number,
  renderAtFullQuality: () => void,
) {
  const idleWindow = window as unknown as IdleWindow;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
  let idleHandle: number | null = null;
  let timeoutHandle: number | null = null;
  let cancelled = false;

  const refine = () => {
    if (cancelled) return;
    renderer.setPixelRatio(pixelRatio);
    keyLight.shadow.map?.dispose();
    keyLight.shadow.map = null;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.needsUpdate = true;
    renderAtFullQuality();
  };

  if (idleWindow.requestIdleCallback) {
    idleHandle = idleWindow.requestIdleCallback(refine, { timeout: 900 });
  } else {
    timeoutHandle = window.setTimeout(refine, 360);
  }

  return () => {
    cancelled = true;
    if (idleHandle !== null) idleWindow.cancelIdleCallback?.(idleHandle);
    if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
  };
}
