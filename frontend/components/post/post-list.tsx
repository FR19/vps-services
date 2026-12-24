'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

export type ListItem = {
  slug: string;
  series: string;
  seriesSlug?: string;
  part?: number; // numbered series are listed in reading order
  name: string;
  sub: string;
  kind: string;
  badge?: string; // preview only: "Draft", "Scheduled 1 February 2027"
  haystack: string;
};

// Numbered parts in order; anything else keeps the newest-first order it came in.
function inReadingOrder(items: ListItem[]): ListItem[] {
  if (!items.some((p) => p.part)) return items;
  return [...items].sort((a, b) => (a.part ?? Infinity) - (b.part ?? Infinity));
}

// The query comes from ?q=, which the search in the navbar keeps up to date.
export function PostList({ items }: { items: ListItem[] }) {
  const q = (useSearchParams().get('q') ?? '').trim();
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((p) => terms.every((t) => p.haystack.includes(t)));
  const series = Array.from(new Set(shown.map((p) => p.series)));
  const seriesSlug = (name: string) => items.find((p) => p.series === name)?.seriesSlug;
  const showAll = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('q');
    window.history.replaceState(null, '', url);
  };

  return (
    <>
      {terms.length > 0 && (
        <div aria-live="polite" className="mt-10 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-muted">
          {shown.length > 0 ? (
            <p>
              {shown.length === 1 ? '1 post matches' : `${shown.length} posts match`} <span className="text-fg">&ldquo;{q}&rdquo;</span>
            </p>
          ) : (
            <p>
              Nothing matches <span className="text-fg">&ldquo;{q}&rdquo;</span>. Try a technique such as &ldquo;heap&rdquo; or &ldquo;sqli&rdquo;.
            </p>
          )}
          <button type="button" onClick={showAll} className="hit text-sm text-signal underline-offset-4 hover:underline">
            Show all posts
          </button>
        </div>
      )}

      {series.map((s) => (
        <section key={s} className="mt-12">
          <div className="flex items-end gap-6">
            <h2 className="display min-w-0 text-xl">
              {seriesSlug(s) ? (
                <Link href={`/blog/series/${seriesSlug(s)}`} className="hit hover:text-signal">
                  {s}
                </Link>
              ) : (
                s
              )}
            </h2>
            <span aria-hidden className="mb-2 h-px flex-1 bg-line" />
          </div>
          <ul className="mt-5 divide-y divide-line/70">
            {inReadingOrder(shown.filter((p) => p.series === s)).map((p) => (
                <li key={p.slug}>
                  <Link href={`/blog/${p.slug}`} className="group grid gap-1 py-4 md:grid-cols-[14rem_1fr_auto] md:items-baseline md:gap-6">
                    <span className="font-semibold text-fg group-hover:text-signal">{p.name}</span>
                    <span className="text-muted">
                      {p.badge && <span className="mr-2 rounded border border-reverse/50 px-1.5 py-0.5 text-xs text-reverse">{p.badge}</span>}
                      {p.sub}
                    </span>
                    <span className="text-sm text-muted">{p.kind}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
