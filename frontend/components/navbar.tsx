'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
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
  const solid = !overHero || scrolled;

  return (
    <header
      className={cn(
        'no-print sticky top-0 z-40 border-b transition-[background-color,border-color] duration-300',
        solid ? 'border-line/70 bg-bg/80 backdrop-blur' : 'border-transparent bg-transparent',
      )}
    >
      <nav className="relative mx-auto flex h-14 max-w-page items-center justify-between px-5 sm:px-8">
        <Link href="/" className="display text-base text-fg">
          tukangketik<span className="text-signal">.</span>
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
        {/* search is for the blog only, so it isn't shown on the CV */}
        {(pathname === '/blog' || pathname.startsWith('/blog/')) && (
          <Suspense fallback={null}>
            <NavSearch />
          </Suspense>
        )}
        <ul className="flex items-center gap-1 text-sm">
          {navItems.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-md px-3 py-1.5 font-medium transition-colors',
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
