import { useEffect, useState } from 'react';

interface Burst {
  id: number;
  x: number;
  y: number;
}

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [role="tab"], [role="menuitem"], header, .interactive-mug, .interactive-board, .interactive-keychain, .interactive-magnetic-sheet, .interactive-bamboo-brush, .mug-artwork-controls, .bamboo-hairbrush-engraving-controls';

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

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
      setBursts((prev) => [...prev.slice(-4), { id, x: event.clientX, y: event.clientY }]);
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
          <circle cx="32" cy="32" r="10" className="click-burst__ring" />
          {RAYS.map((deg) => (
            <g key={deg} transform={`rotate(${deg} 32 32)`}>
              <polygon
                points="32,4 34.2,17 29.8,17"
                className="click-burst__ray"
              />
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}
