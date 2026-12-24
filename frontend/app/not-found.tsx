import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

const ways = [
  { href: '/', label: 'Portfolio' },
  { href: '/cv', label: 'Resume' },
  { href: '/blog', label: 'Blog' },
];

// Any URL outside /blog that doesn't exist. /blog has its own "Post not found".
export default function NotFound() {
  return (
    <div className="mx-auto max-w-page px-5 pb-24 pt-16 sm:px-8 md:pt-24">
      <p className="display text-signal">404</p>
      <h1 className="display mt-2 text-[clamp(1.75rem,4vw,2.5rem)] leading-tight">There&rsquo;s no page here</h1>
      <p className="mt-3 max-w-measure text-muted">The address may be mistyped, or the page has moved. These ones exist:</p>
      <ul className="mt-8 flex flex-wrap gap-3">
        {ways.map((w) => (
          <li key={w.href}>
            <Link
              href={w.href}
              className="inline-flex min-h-11 items-center rounded-md border border-line px-4 text-sm font-semibold transition-colors hover:border-signal hover:text-signal"
            >
              {w.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
