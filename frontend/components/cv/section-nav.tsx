'use client';

import { type MouseEvent, useEffect, useRef, useState } from 'react';

export type NavTab = { id: string; label: string };

const NAVBAR = 56; // h-14

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Sticky tab bar for the CV. It slides in under the navbar once the hero has
 * scrolled away. A tab scrolls smoothly to its section, and an underline follows
 * whichever section is being read. Plain #anchors keep it working without JS.
 */
export default function SectionNav({ tabs }: { tabs: NavTab[] }) {
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const lockUntil = useRef(0); // while a tab click scrolls, don't let the spy move the underline

  // Scroll spy: which section is current, and has the hero gone?
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const hero = document.querySelector('.hero');
      setVisible(!!hero && hero.getBoundingClientRect().bottom < NAVBAR + 40);
      if (Date.now() < lockUntil.current) return;

      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current: string | null = null;
      for (const tab of tabs) {
        const el = document.getElementById(tab.id);
        // Current once its top reaches the spot a tab click scrolls it to (its scroll-margin).
        if (el && el.getBoundingClientRect().top <= parseFloat(getComputedStyle(el).scrollMarginTop) + 16) current = tab.id;
      }
      setActive(atBottom ? tabs[tabs.length - 1].id : current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const unlock = () => {
      lockUntil.current = 0;
      onScroll();
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('scrollend', unlock);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scrollend', unlock);
    };
  }, [tabs]);

  // Move the underline under the active tab (and keep that tab in view on narrow screens).
  useEffect(() => {
    const list = listRef.current;
    const tab = active ? list?.querySelector<HTMLElement>(`[data-tab="${active}"]`) : null;
    if (!list || !tab) {
      setBar(null);
      return;
    }
    const place = () => setBar({ left: tab.offsetLeft, width: tab.offsetWidth });
    place();
    const target = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
    list.scrollTo({ left: target, behavior: reducedMotion() ? 'auto' : 'smooth' });
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [active]);

  const go = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const section = document.getElementById(id);
    if (!section) return;
    event.preventDefault();
    lockUntil.current = Date.now() + 1200;
    setActive(id);
    section.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
    // Re-trigger the arrival sweep on the section heading.
    document.querySelectorAll('section[data-arrived]').forEach((el) => el.removeAttribute('data-arrived'));
    void section.offsetWidth;
    section.setAttribute('data-arrived', '');
  };

  return (
    <nav
      aria-label="CV sections"
      data-visible={visible ? '' : undefined}
      className="section-nav no-print fixed inset-x-0 top-14 z-30 border-b border-line/70 bg-bg/85 backdrop-blur"
    >
      <ul
        ref={listRef}
        className="no-scrollbar relative mx-auto flex max-w-page gap-1 overflow-x-auto px-3 text-sm sm:px-6"
      >
        {tabs.map((tab) => (
          <li key={tab.id} className="shrink-0">
            <a
              href={`#${tab.id}`}
              data-tab={tab.id}
              tabIndex={visible ? undefined : -1}
              aria-current={active === tab.id ? 'location' : undefined}
              onClick={(e) => go(e, tab.id)}
              className="block px-3 py-3 font-medium text-muted transition-colors hover:text-fg aria-[current]:text-fg"
            >
              {tab.label}
            </a>
          </li>
        ))}
        <li
          aria-hidden
          className="section-nav-bar pointer-events-none absolute bottom-0 h-0.5 rounded-full bg-signal"
          style={bar ? { left: bar.left, width: bar.width, opacity: 1 } : { opacity: 0 }}
        />
      </ul>
    </nav>
  );
}
