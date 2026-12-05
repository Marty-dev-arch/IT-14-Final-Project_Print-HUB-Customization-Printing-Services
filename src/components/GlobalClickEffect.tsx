import { useEffect, useState } from 'react';

interface Burst {
  id: number;
  x: number;
  y: number;
  variant: 0 | 1;
}

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [role="tab"], [role="menuitem"], header, .interactive-mug, .interactive-board, .interactive-keychain, .interactive-magnetic-sheet, .interactive-bamboo-brush, .mug-artwork-controls, .bamboo-hairbrush-engraving-controls';

/** Sleek anime-style SVG spark burst on blank space / plain text pointerdown. */
export function GlobalClickEffect() {
  const [bursts, setBursts] = useState<Burst[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let nextId = 1;
    const timers: number[] = [];

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      if ((event.target as HTMLElement | null)?.closest(INTERACTIVE_SELECTOR)) return;
      const id = nextId++;
      const variant: 0 | 1 = id % 2 === 1 ? 0 : 1;
      setBursts((prev) => [...prev.slice(-4), { id, x: event.clientX, y: event.clientY, variant }]);
      const timer = window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 480);
      timers.push(timer);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  if (bursts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[120] overflow-hidden" aria-hidden="true">
      {bursts.map((burst) => (
        <svg
          key={burst.id}
          viewBox="0 0 64 64"
          className="click-burst"
          style={{ left: burst.x, top: burst.y }}
        >
          <polygon points="16,27 5,32 16,37" className="click-burst__left" />
          <polygon points="27,15 32,4 37,15" className="click-burst__center" />
          <polygon points="48,27 59,32 48,37" className="click-burst__right" />
          <path
            d={
              burst.variant === 0
                ? 'M25 38a5.2 5.2 0 0 1-.8-10.3 6.2 6.2 0 0 1 12-1.2 5.2 5.2 0 0 1 3.5 9.1A5.2 5.2 0 0 1 34 38Z'
                : 'M21 37c-2.5 0-4.2-1.8-4.2-4 0-2 1.4-3.6 3.3-3.9.9-3 3.7-5 6.9-5 3.6 0 6.5 2.6 7 6 2 .3 3.5 1.9 3.5 3.8 0 2.1-1.7 3.1-4.1 3.1Z'
            }
            className="click-burst__cloud"
          />
        </svg>
      ))}
    </div>
  );
}
