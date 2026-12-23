'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import NavSearch from '@/components/nav-search';
import { cn } from '@/lib/utils';

const navItems = [
  { name: 'CV', href: '/cv' },
  { name: 'Blog', href: '/blog' },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="no-print sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur">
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
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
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
