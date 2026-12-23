import type { MetadataRoute } from 'next';
import { BLOG_API_URL, type Summary } from '@/lib/blog';

export const dynamic = 'force-dynamic';

const SITE = process.env.SITE_URL ?? 'https://tukangketik.net';

// Public pages only: released public posts and their series. Private posts and the hidden
// list never appear here.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, changeFrequency: 'monthly', priority: 1 },
    { url: `${SITE}/cv`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE}/blog`, changeFrequency: 'weekly', priority: 0.8 },
  ];
  try {
    const res = await fetch(`${BLOG_API_URL}/posts`, { cache: 'no-store' });
    if (!res.ok) return pages;
    const posts = ((await res.json()) as { posts: Summary[] }).posts;
    const series = new Set<string>();
    for (const p of posts) {
      pages.push({ url: `${SITE}/blog/${p.slug}`, lastModified: p.publishAt ?? p.date, priority: 0.6 });
      if (p.seriesSlug) series.add(p.seriesSlug);
    }
    series.forEach((s) => pages.push({ url: `${SITE}/blog/series/${s}`, priority: 0.5 }));
  } catch {
    // blog-service down: still list the main pages
  }
  return pages;
}
