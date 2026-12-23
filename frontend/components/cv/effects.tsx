'use client';

import { useEffect } from 'react';

/**
 * Page-wide progressive enhancement, mounted once:
 * - [data-reveal] elements get [data-shown] when they scroll into view.
 * - [data-spotlight] elements get --mx/--my (pointer position) for hover glows.
 * Without JS (or with reduced motion) everything is simply visible; see globals.css.
 */
export default function Effects() {
  useEffect(() => {
    const revealed = document.querySelectorAll<HTMLElement>('[data-reveal]');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-shown', '');
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.08 },
    );
    revealed.forEach((el) => observer.observe(el));

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const target = (event.target as Element | null)?.closest<HTMLElement>('[data-spotlight]');
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      target.style.setProperty('--my', `${event.clientY - rect.top}px`);
      if (target.classList.contains('hero')) {
        // The hero's dot grid is full-bleed and starts 4rem above the hero.
        target.style.setProperty('--grid-x', `${event.clientX}px`);
        target.style.setProperty('--grid-y', `${event.clientY - rect.top + 64}px`);
      }
    };
    document.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      observer.disconnect();
      document.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return null;
}
