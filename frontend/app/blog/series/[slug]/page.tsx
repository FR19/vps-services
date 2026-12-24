import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ArrowLeft } from 'lucide-react';
import { formatDate, formatRelease, getSeries, SLUG, splitTitle } from '@/lib/blog';

type Props = { params: { slug: string } };

const load = cache((slug: string) => (SLUG.test(slug) ? getSeries(slug) : Promise.resolve({ kind: 'missing' as const })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load(params.slug);
  if (r.kind !== 'ok') return { title: 'Not found', robots: { index: false } };
  return { title: r.data.name, alternates: { canonical: `/blog/series/${r.data.slug}` } };
}

export default async function SeriesPage({ params }: Props) {
  const r = await load(params.slug);
  if (r.kind !== 'ok') notFound();
  const s = r.data;
  const numbered = s.posts.some((p) => p.part) || s.upcoming.some((u) => u.part);
  const released = s.posts.filter((p) => p.status === 'published').length;

  return (
    <div className="mx-auto max-w-page px-5 pb-24 pt-12 sm:px-8 md:pt-16">
      <Link
        href="/blog"
        className="hit group -ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-muted transition-colors hover:text-signal"
      >
        <ArrowLeft aria-hidden className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" />
        All posts
      </Link>
      <h1 className="display mt-8 text-[clamp(2.25rem,5.5vw,4rem)] leading-none">{s.name}</h1>
      <p className="mt-4 text-muted">
        {s.upcoming.length > 0
          ? `${released} of ${s.total} parts out. The rest are on their way.`
          : `${s.total} ${s.total === 1 ? 'post' : 'posts'}`}
      </p>

      <ol className="mt-10 divide-y divide-line/70 border-y border-line/70">
        {s.posts.map((p, i) => {
          const [name, sub] = splitTitle(p.title);
          return (
            <li key={p.slug}>
              <Link href={`/blog/${p.slug}`} className="group grid gap-1 py-5 md:grid-cols-[4rem_1fr_auto] md:items-baseline md:gap-6">
                <span className="display text-lg text-muted group-hover:text-signal">{numbered ? (p.part ?? '') : i + 1}</span>
                <span>
                  <span className="block font-semibold text-fg group-hover:text-signal">{name}</span>
                  {sub && <span className="mt-1 block text-muted">{sub}</span>}
                </span>
                <span className="text-sm text-muted">
                  {p.status === 'published' ? formatDate(p.date) : p.status === 'draft' ? 'Draft' : `Scheduled ${formatRelease(p.publishAt!)}`}
                </span>
              </Link>
            </li>
          );
        })}
        {s.upcoming.map((u) => {
          const [name, sub] = splitTitle(u.title);
          return (
            <li key={`${u.part}-${u.title}`} className="grid gap-1 py-5 opacity-60 md:grid-cols-[4rem_1fr_auto] md:items-baseline md:gap-6">
              <span className="display text-lg text-muted">{u.part ?? ''}</span>
              <span>
                <span className="block font-semibold text-fg">{name}</span>
                {sub && <span className="mt-1 block text-muted">{sub}</span>}
              </span>
              <span className="text-sm text-muted">
                Coming <time dateTime={u.publishAt}>{formatRelease(u.publishAt)}</time>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
