'use client';

import { useEffect, useRef } from 'react';

const SEEN = 'pf-intro-seen';

/**
 * First visit of a session: a counter runs to 100 while the page settles, then the panel
 * lifts away and <html data-ready> starts the hero's entrance. Later visits, reduced motion
 * and no-JS skip it (the panel only shows under html.js:not(.pf-intro-seen), see portfolio.css).
 */
export default function Loader() {
  const ref = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const ready = () => root.setAttribute('data-ready', '');
    // The inline script in app/layout.tsx sets this class before first paint; it also covers
    // coming back to this page later in the session through client-side navigation.
    if (root.classList.contains(SEEN)) {
      ref.current?.remove();
      ready();
      return () => root.removeAttribute('data-ready');
    }
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      // Storage blocked: the intro simply plays again on the next full load.
    }

    let frame = 0;
    const start = performance.now();
    const DURATION = 1300;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION);
      const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      if (countRef.current) countRef.current.textContent = String(Math.round(eased * 100));
      ref.current?.style.setProperty('--load', eased.toFixed(3));
      if (p < 1) frame = requestAnimationFrame(step);
      else {
        ref.current?.setAttribute('data-done', '');
        window.setTimeout(ready, 250);
        window.setTimeout(() => {
          root.classList.add(SEEN);
          ref.current?.remove();
        }, 1200);
      }
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      root.removeAttribute('data-ready');
    };
  }, []);

  return (
    <div ref={ref} className="pf-loader" aria-hidden>
      <div className="pf-loader-inner">
        <span className="pf-loader-name">tukangketik</span>
        <span className="pf-loader-count">
          <span ref={countRef}>0</span>%
        </span>
      </div>
      <span className="pf-loader-bar" />
    </div>
  );
}
