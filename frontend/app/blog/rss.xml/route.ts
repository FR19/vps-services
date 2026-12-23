import { BLOG_API_URL, type Summary } from '@/lib/blog';

export const dynamic = 'force-dynamic';

const SITE = process.env.SITE_URL ?? 'https://tukangketik.net';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** RSS feed of released public posts. Asks blog-service as an anonymous reader. */
export async function GET() {
  let posts: Summary[] = [];
  try {
    const res = await fetch(`${BLOG_API_URL}/posts`, { cache: 'no-store' });
    if (res.ok) posts = ((await res.json()) as { posts: Summary[] }).posts;
    else return new Response('Feed unavailable', { status: 502 });
  } catch {
    return new Response('Feed unavailable', { status: 502 });
  }
  const items = posts
    .slice(0, 50)
    .map((p) => {
      const url = `${SITE}/blog/${p.slug}`;
      const date = p.publishAt ? new Date(p.publishAt) : new Date(`${p.date}T00:00:00Z`);
      return `    <item>
      <title>${esc(p.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${date.toUTCString()}</pubDate>${p.description ? `\n      <description>${esc(p.description)}</description>` : ''}${p.tags.map((t) => `\n      <category>${esc(t)}</category>`).join('')}
    </item>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Fakhrur Razi: Blog</title>
    <link>${SITE}/blog</link>
    <description>Notes on security work, from both the attacking and the defending side, plus the things I build and CTFs.</description>
    <language>en</language>
    <atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
