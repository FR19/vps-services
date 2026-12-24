'use client';

import { Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export const BLOG_LIST = '/blog';

function setUrlQuery(v: string) {
  const url = new URL(window.location.href);
  if (v.trim()) url.searchParams.set('q', v.trim());
  else url.searchParams.delete('q');
  window.history.replaceState(null, '', url);
}

export default function NavSearch() {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const onList = pathname === BLOG_LIST;
  const [q, setQ] = useState(onList ? params.get('q') ?? '' : '');
  const [open, setOpen] = useState(false); // phone: field expanded
  const input = useRef<HTMLInputElement>(null);

  // Follow the URL when it changes from elsewhere (e.g. "show all posts").
  useEffect(() => {
    if (onList) setQ(params.get('q') ?? '');
  }, [onList, params]);

  // "/" focuses the search from anywhere on the site.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => input.current?.focus());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const change = (v: string) => {
    setQ(v);
    if (onList) setUrlQuery(v); // filter the list live
  };
  const close = () => {
    change('');
    setOpen(false);
    input.current?.blur();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); requestAnimationFrame(() => input.current?.focus()); }}
        aria-label="Search posts"
        className={cn('grid h-11 w-11 place-items-center rounded-md text-muted hover:text-fg sm:hidden', open && 'hidden')}
      >
        <Search aria-hidden className="h-4 w-4" />
      </button>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          input.current?.blur();
          if (!onList) router.push(q.trim() ? `${BLOG_LIST}?q=${encodeURIComponent(q.trim())}` : BLOG_LIST);
        }}
        className={cn(
          'items-center gap-2 rounded-md border border-field bg-surface/70 px-2.5 transition-colors focus-within:border-signal',
          // phone: covers the nav row when open; wider screens: always shown
          open ? 'absolute inset-x-5 top-1/2 flex -translate-y-1/2 bg-surface sm:static sm:translate-y-0' : 'hidden sm:flex',
        )}
      >
        <Search aria-hidden className="h-3.5 w-3.5 shrink-0 text-muted" />
        <label htmlFor="nav-search" className="sr-only">Search posts</label>
        <input
          ref={input}
          id="nav-search"
          type="search"
          value={q}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && close()}
          onBlur={() => !q && setOpen(false)}
          placeholder="Search posts"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          className="w-full min-w-0 appearance-none bg-transparent py-1.5 text-sm text-fg placeholder:text-muted/70 focus:outline-none sm:w-40 lg:w-52 [&::-webkit-search-cancel-button]:hidden"
        />
        {q || open ? (
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={close} aria-label="Clear search" className="hit rounded p-0.5 text-muted hover:text-fg">
            <X aria-hidden className="h-3.5 w-3.5" />
          </button>
        ) : (
          <kbd aria-hidden className="rounded border border-line px-1.5 text-[11px] leading-4 text-muted">/</kbd>
        )}
      </form>
    </>
  );
}
