'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import NavSearch from '@/components/nav-search';
import { cn } from '@/lib/utils';

const navItems = [
  { name: 'Portfolio', href: '/' },
  { name: 'Resume', href: '/cv' },
  { name: 'Blog', href: '/blog' },
];

export default function Navbar() {
  const pathname = usePathname();
  // On the home page the bar starts see-through over the hero and turns solid once you scroll.
  const overHero = pathname === '/';
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!overHero) return;
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [overHero]);
  // Phones (below 640px): the links fold into a menu, so the bar never scrolls sideways.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [menuOpen]);
  const solid = !overHero || scrolled || menuOpen;

  return (
    <header
      className={cn(
        'no-print sticky top-0 z-40 border-b transition-[background-color,border-color] duration-300',
        solid ? 'border-line/70 bg-bg/80 backdrop-blur' : 'border-transparent bg-transparent',
      )}
    >
      <nav ref={navRef} className="relative mx-auto flex h-14 max-w-page items-center justify-between px-5 sm:px-8">
        <Link href="/" className="hit display text-base text-fg">
          tukangketik<span className="text-signal">.</span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
        {/* search is for the blog only, so it isn't shown on the CV */}
        {(pathname === '/blog' || pathname.startsWith('/blog/')) && (
          <Suspense fallback={null}>
            <NavSearch />
          </Suspense>
        )}
        <button
          ref={menuButton}
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-controls="site-menu"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          className="-mr-2.5 grid h-11 w-11 place-items-center rounded-md text-muted hover:text-fg sm:hidden"
        >
          {menuOpen ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
        </button>
        <ul
          id="site-menu"
          className={cn(
            'text-sm sm:flex sm:items-center sm:gap-1',
            menuOpen
              ? 'absolute inset-x-0 top-full grid gap-1 border-b border-line/70 bg-bg px-3 pb-3 pt-2 sm:static sm:border-0 sm:bg-transparent sm:p-0'
              : 'hidden',
          )}
        >
          {navItems.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 items-center rounded-md px-3 font-medium transition-colors sm:min-h-0 sm:py-1.5',
                    'hit',
                    active ? 'bg-surface text-fg' : 'text-muted hover:text-fg',
                  )}
                >
                  {item.name}
                </Link>
              </li>
            );
          })}
        </ul>
        </div>
      </nav>
    </header>
  );
}
