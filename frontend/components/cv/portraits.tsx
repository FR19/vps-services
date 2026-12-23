'use client';

import Image from 'next/image';
import { type PointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from 'react';

const INTERVAL = 5500; // ms each portrait stays on screen during the rotation

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Targeting reticle drawn around the portrait. */
function Reticle({ lockRef }: { lockRef: RefObject<HTMLDivElement> }) {
  return (
    <div ref={lockRef} aria-hidden className="no-print pointer-events-none absolute inset-0">
      <svg viewBox="0 0 200 200" className="h-full w-full text-signal">
        <g className="reticle-spin" style={{ transformOrigin: '100px 100px' }}>
          <circle
            cx="100"
            cy="100"
            r="97"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="0.6"
            strokeDasharray="2 5"
          />
          {[0, 90, 180, 270].map((deg) => (
            <line
              key={deg}
              x1="100"
              y1="1"
              x2="100"
              y2="9"
              stroke="currentColor"
              strokeWidth="1.2"
              transform={`rotate(${deg} 100 100)`}
            />
          ))}
        </g>
        <g className="reticle-spin-reverse" style={{ transformOrigin: '100px 100px' }}>
          <circle
            cx="100"
            cy="100"
            r="90"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.3"
            strokeWidth="0.5"
            strokeDasharray="40 18 6 18"
          />
        </g>
      </svg>
    </div>
  );
}

/**
 * The hero portrait. With several portraits it rotates through them once, then settles on
 * the main one; the reticle "locks on" at every swap. Dots and swipes switch by hand, and
 * hovering pauses. Reduced motion and print only ever show the main portrait unless asked.
 */
export default function Portraits({ urls, name }: { urls: string[]; name: string }) {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(urls.length > 1); // stops after one loop or any manual choice
  const [paused, setPaused] = useState(false);
  const lockRef = useRef<HTMLDivElement>(null);
  const swipeX = useRef<number | null>(null);

  const show = useCallback(
    (next: number) => {
      setActive((current) => {
        const target = ((next % urls.length) + urls.length) % urls.length;
        if (target !== current && !reducedMotion()) {
          lockRef.current?.animate(
            [
              { transform: 'scale(1) rotate(0deg)' },
              { transform: 'scale(0.9) rotate(45deg)', offset: 0.45 },
              { transform: 'scale(1) rotate(90deg)' },
            ],
            { duration: 900, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
          );
        }
        return target;
      });
    },
    [urls.length],
  );

  // One automatic loop: 0 -> 1 -> ... -> last -> back to 0, then stop.
  useEffect(() => {
    if (!auto || paused || reducedMotion()) return;
    const id = window.setTimeout(() => {
      show(active + 1);
      if (active + 1 >= urls.length) setAuto(false);
    }, INTERVAL);
    return () => window.clearTimeout(id);
  }, [auto, paused, active, urls.length, show]);

  const pick = (i: number) => {
    setAuto(false);
    show(i);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') swipeX.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (swipeX.current === null) return;
    const dx = e.clientX - swipeX.current;
    swipeX.current = null;
    if (Math.abs(dx) > 40) pick(active + (dx < 0 ? 1 : -1));
  };

  return (
    <>
      <div
        className="relative aspect-square touch-pan-y"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeX.current = null)}
      >
        <div aria-hidden className="absolute inset-[7%] rounded-full bg-signal print:bg-signal/20" />
        <Reticle lockRef={lockRef} />
        {/* Clip only below the disc's centre line so the head can break out of the circle. */}
        <div className="absolute inset-x-[7%] bottom-[7%] top-[-8%] overflow-hidden rounded-b-full">
          {urls.map((url, i) => (
            <Image
              key={url}
              src={url}
              alt={i === 0 ? `Portrait of ${name}` : ''}
              aria-hidden={i === active ? undefined : true}
              width={640}
              height={640}
              priority={i === 0}
              data-active={i === active ? '' : undefined}
              className={`portrait-img absolute bottom-0 left-1/2 w-[118%] max-w-none ${i === 0 ? '' : 'print:hidden'}`}
            />
          ))}
        </div>
      </div>

      {urls.length > 1 && (
        <div className="no-print mt-3 flex justify-center gap-2" role="group" aria-label="Portraits">
          {urls.map((url, i) => (
            <button
              key={url}
              type="button"
              aria-label={`Show portrait ${i + 1} of ${urls.length}`}
              aria-pressed={i === active}
              onClick={() => pick(i)}
              className="group grid h-6 w-6 place-items-center rounded-full"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 ${
                  i === active ? 'w-5 bg-signal' : 'w-1.5 bg-muted/50 group-hover:bg-muted'
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
