import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { unlockAction } from '@/app/blog/actions';
import { Markdown, slugify } from '@/components/post/markdown';
import { UnlockForm } from '@/components/post/unlock-form';
import { formatDate, formatRelease, getPost, SLUG, splitTitle, type Post } from '@/lib/blog';
import { highlightMarkdown } from '@/lib/highlight';

type Props = { params: { slug: string } };

// generateMetadata and the page both need the post; cache() makes it one request.
const load = cache((slug: string) => (SLUG.test(slug) ? getPost(slug) : Promise.resolve({ kind: 'missing' as const })));

const LOCKED_TITLE = 'Password protected';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load(params.slug);
  if (r.kind === 'missing') return { title: 'Not found', robots: { index: false } };
  if (r.kind === 'locked') return { title: LOCKED_TITLE, robots: { index: false, follow: false } };
  const p = r.data;
  const listed = p.status === 'published' && !p.private;
  return {
    title: splitTitle(p.title)[0],
    description: p.description,
    alternates: { canonical: `/blog/${p.slug}` },
    robots: listed ? undefined : { index: false, follow: false },
    openGraph: listed
      ? { type: 'article', title: p.title, description: p.description, publishedTime: p.date, authors: [p.author], tags: p.tags, url: `/blog/${p.slug}` }
      : undefined,
  };
}

export default async function PostPage({ params }: Props) {
  const r = await load(params.slug);
  if (r.kind === 'missing') notFound();
  if (r.kind === 'locked') {
    return (
      <UnlockForm
        action={unlockAction.bind(null, params.slug)}
        title={LOCKED_TITLE}
        hint="This post is private. Enter the password you were given to read it."
      />
    );
  }
  const post = r.data;
  const highlighted = await highlightMarkdown(post.body);
  return <Article post={post} highlighted={highlighted} />;
}

function Article({ post, highlighted }: { post: Post; highlighted: Map<string, string> }) {
  const [title, subtitle] = splitTitle(post.title);
  const toc = Array.from(post.body.matchAll(/^## (.+)$/gm), (h) => ({ id: slugify(h[1]), label: h[1] }));
  const nav = post.seriesNav;
  const back = post.private ? { href: '/blog/private', label: 'Private posts' } : { href: '/blog', label: 'All posts' };

  return (
    <div className="mx-auto max-w-page px-5 pb-24 sm:px-8">
      <header className="border-b border-line pb-10 pt-12 md:pt-16">
        <Link
          href={back.href}
          className="hit group -ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-muted transition-colors hover:text-signal"
        >
          <ArrowLeft aria-hidden className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" />
          {back.label}
        </Link>
        {(post.status !== 'published' || post.private) && <Status post={post} />}
        <p className="mt-8 text-sm font-medium text-signal">
          {nav ? (
            <Link href={`/blog/series/${nav.slug}`} className="hit hover:underline">
              {nav.name}
            </Link>
          ) : (
            post.series ?? post.event
          )}
          {nav?.part ? <span className="text-muted">{`, part ${nav.part} of ${nav.total}`}</span> : null}
        </p>
        <h1 className="display mt-3 max-w-4xl text-[clamp(2.25rem,5.5vw,4rem)] leading-[1.02]">{title}</h1>
        {subtitle && <p className="mt-4 max-w-3xl text-lg text-fg/85 md:text-xl">{subtitle}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
          <span>{post.readingMinutes} min read</span>
          {post.tags.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Tags">
              {post.tags.map((t) => (
                <li key={t}>
                  <Link href={`/blog?q=${encodeURIComponent(t)}`} className="hit block rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-signal hover:text-fg">
                    {t}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <div className="mt-10 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="min-w-0 max-w-[70ch]">
          <article className="post">
            <Markdown source={post.body} highlighted={highlighted} />
          </article>
          {nav && (nav.prev || nav.next) && <SeriesNav nav={nav} />}
        </div>
        {toc.length > 1 && (
          <aside className="hidden lg:block">
            <nav aria-label="On this page" className="sticky top-24 text-sm">
              <p className="mb-3 font-semibold text-fg">On this page</p>
              <ul className="space-y-2 border-l border-line">
                {toc.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} className="-ml-px block border-l border-transparent py-1 pl-4 text-muted hover:border-signal hover:text-fg">
                      {h.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        )}
      </div>
    </div>
  );
}

// Shown to the author in preview, and on private posts.
function Status({ post }: { post: Post }) {
  const text =
    post.status === 'draft'
      ? 'Draft: only you can see this.'
      : post.status === 'scheduled' && post.publishAt
        ? `Scheduled for ${formatRelease(post.publishAt)}: only you can see this until then.`
        : 'Private post: only people with the password can read it.';
  return <p className="mt-6 inline-block rounded-md border border-reverse/50 px-3 py-1.5 text-sm text-reverse">{text}</p>;
}

function SeriesNav({ nav }: { nav: NonNullable<Post['seriesNav']> }) {
  const label = (l: { title: string; part?: number }) => (l.part ? `Part ${l.part}: ${splitTitle(l.title)[0]}` : splitTitle(l.title)[0]);
  return (
    <nav aria-label={`More from ${nav.name}`} className="mt-16 grid gap-4 border-t border-line pt-8 sm:grid-cols-2">
      {nav.prev ? (
        <Link href={`/blog/${nav.prev.slug}`} className="group rounded-lg border border-line p-4 hover:border-signal">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <ArrowLeft aria-hidden className="h-4 w-4" /> Previous
          </span>
          <span className="mt-1 block font-semibold text-fg group-hover:text-signal">{label(nav.prev)}</span>
        </Link>
      ) : (
        <span className="hidden sm:block" />
      )}
      {nav.next && (
        <Link href={`/blog/${nav.next.slug}`} className="group rounded-lg border border-line p-4 text-right hover:border-signal">
          <span className="flex items-center justify-end gap-1.5 text-sm text-muted">
            Next <ArrowRight aria-hidden className="h-4 w-4" />
          </span>
          <span className="mt-1 block font-semibold text-fg group-hover:text-signal">{label(nav.next)}</span>
        </Link>
      )}
    </nav>
  );
}
