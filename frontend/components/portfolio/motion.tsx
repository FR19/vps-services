'use client';

import { useEffect } from 'react';

/**
 * Page-wide motion for the home page, mounted once. Everything is opt-in by data attribute:
 *
 *   [data-reveal]          gets [data-shown] once it scrolls into view (styles in globals.css)
 *   [data-count="13"]      counts up to its number when shown
 *   [data-parallax="0.2"]  drifts against the scroll relative to the viewport centre
 *   [data-progress]        gets --p (0..1): how far the reader is through it
 *   [data-depth="12"]      follows the mouse inside its [data-depth-root], up to N px
 *   [data-tilt]            tilts toward the mouse and gets --mx/--my for a spotlight
 *   [data-scroll-cue]      gets [data-hidden] once the reader has scrolled a little
 *
 * Nothing moves unless the reader scrolls or points: no endless loops. With reduced motion
 * only the reveals and counters run, and they show their end state at once.
 */
export default function Motion() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = <T extends HTMLElement>(sel: string) => Array.from(document.querySelectorAll<T>(sel));

    // Count-ups and reveals.
    const countUp = (el: HTMLElement) => {
      const to = Number(el.dataset.count);
      if (reduce || !Number.isFinite(to)) {
        el.textContent = String(to);
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / 1400);
        el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.setAttribute('data-shown', '');
          if (el.dataset.count) countUp(el);
          el.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp);
          io.unobserve(el);
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
    );
    // The scroll cue goes away as soon as the reader starts scrolling (reduced motion too).
    const cues = $('[data-scroll-cue]');
    const syncCue = () => cues.forEach((c) => c.toggleAttribute('data-hidden', window.scrollY > 40));
    syncCue();
    window.addEventListener('scroll', syncCue, { passive: true });

    let pending = $('[data-reveal], [data-count]');
    pending.forEach((el) => io.observe(el));

    // A jump (anchor link, fast fling) can carry an element from below the fold to above it
    // without it ever intersecting; reveal anything the reader has already passed.
    const sweep = () => {
      const vh = window.innerHeight;
      pending = pending.filter((el) => {
        if (el.hasAttribute('data-shown')) return false;
        if (el.getBoundingClientRect().top < vh * 0.9) {
          el.setAttribute('data-shown', '');
          if (el.dataset.count) countUp(el);
          el.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp);
          io.unobserve(el);
          return false;
        }
        return true;
      });
      if (!pending.length) window.removeEventListener('scroll', sweep);
    };
    window.addEventListener('scroll', sweep, { passive: true });

    if (reduce)
      return () => {
        io.disconnect();
        window.removeEventListener('scroll', sweep);
        window.removeEventListener('scroll', syncCue);
      };

    // Native scrolling; these only update when the page actually scrolls or resizes.
    const parallax = $('[data-parallax]');
    const progress = $('[data-progress]');
    const depthRoots = $('[data-depth-root]');

    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      for (const el of parallax) {
        const r = el.parentElement!.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) continue;
        const offset = r.top + r.height / 2 - vh / 2;
        el.style.transform = `translate3d(0,${(offset * Number(el.dataset.parallax)).toFixed(1)}px,0)`;
      }
      for (const el of progress) {
        const r = el.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (vh * 0.6 - r.top) / r.height));
        el.style.setProperty('--p', p.toFixed(3));
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    // Mouse: depth layers and tilting cards.
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      for (const root of depthRoots) {
        const r = root.getBoundingClientRect();
        if (e.clientY < r.top - 100 || e.clientY > r.bottom + 100) continue;
        const nx = (e.clientX - (r.left + r.width / 2)) / r.width;
        const ny = (e.clientY - (r.top + r.height / 2)) / r.height;
        root.querySelectorAll<HTMLElement>('[data-depth]').forEach((el) => {
          const d = Number(el.dataset.depth);
          el.style.translate = `${(nx * d).toFixed(1)}px ${(ny * d).toFixed(1)}px`;
        });
      }
      const card = (e.target as Element | null)?.closest<HTMLElement>('[data-tilt]');
      if (card) {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const yy = (e.clientY - r.top) / r.height;
        card.style.setProperty('--rx', `${((0.5 - yy) * 8).toFixed(2)}deg`);
        card.style.setProperty('--ry', `${((x - 0.5) * 10).toFixed(2)}deg`);
        card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--my', `${(yy * 100).toFixed(1)}%`);
      }
    };
    const onLeave = (e: PointerEvent) => {
      const card = e.target as HTMLElement;
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    };
    const tilts = $('[data-tilt]');
    tilts.forEach((c) => c.addEventListener('pointerleave', onLeave));
    window.addEventListener('pointermove', onMove, { passive: true });

    return () => {
      io.disconnect();
      window.removeEventListener('scroll', sweep);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', syncCue);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pointermove', onMove);
      tilts.forEach((c) => c.removeEventListener('pointerleave', onLeave));
    };
  }, []);

  return null;
}
