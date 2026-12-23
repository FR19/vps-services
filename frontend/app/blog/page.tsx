import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PostList, type ListItem } from '@/components/post/post-list';
import { formatRelease, getPosts, splitTitle, type Summary } from '@/lib/blog';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Notes on security work, from both the attacking and the defending side, plus the things I build and CTFs.',
  alternates: { canonical: '/blog', types: { 'application/rss+xml': '/blog/rss.xml' } },
};

const CATEGORY: Record<string, string> = { pwn: 'binary exploitation', web: 'web exploitation', machine: 'boot2root' };
const OTHER_POSTS = 'Other posts';

function badge(p: Summary): string | undefined {
  if (p.status === 'draft') return 'Draft';
  if (p.status === 'scheduled' && p.publishAt) return `Scheduled ${formatRelease(p.publishAt)}`;
  return undefined;
}

function toItem(p: Summary): ListItem {
  const [name, sub] = splitTitle(p.title);
  const cat = p.category ?? '';
  return {
    slug: p.slug,
    series: p.series || OTHER_POSTS,
    seriesSlug: p.seriesSlug,
    part: p.part,
    name,
    sub,
    kind: [cat, p.difficulty].filter(Boolean).join(', '),
    badge: badge(p),
    haystack: [p.title, p.description, p.series, cat, CATEGORY[cat], p.difficulty, ...p.tags, ...p.tags.map((t) => t.replace(/-/g, ' '))]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  };
}

export default async function BlogPage() {
  const posts = await getPosts();
  return (
    <div className="mx-auto max-w-page px-5 pb-24 pt-12 sm:px-8 md:pt-16">
      <h1 className="display text-[clamp(2.25rem,5.5vw,4rem)] leading-none">Blog</h1>
      <p className="mt-4 max-w-measure text-lg text-muted">
        Notes on security work, from both the attacking and the defending side, plus the things I build and CTFs, written so you can follow
        the reasoning, not just the result.
      </p>
      {posts.length === 0 ? (
        <p className="mt-12 text-muted">No posts yet.</p>
      ) : (
        <Suspense fallback={null}>
          <PostList items={posts.map(toItem)} />
        </Suspense>
      )}
    </div>
  );
}
