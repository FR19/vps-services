import { cookies } from 'next/headers';
import { BLOG_API_URL, PREVIEW_COOKIE, SLUG, unlockCookie } from '@/lib/blog';

export const dynamic = 'force-dynamic';

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Proxies post images from blog-service, which stays internal. Images in a folder named
 * after a post follow that post's rules, so the reader's unlock and preview cookies go along.
 */
export async function GET(_req: Request, { params }: { params: { path: string[] } }) {
  const parts = params.path;
  if (parts.length < 1 || parts.length > 4 || !parts.every((p) => SEGMENT.test(p) && !p.includes('..'))) {
    return new Response('Not found', { status: 404 });
  }
  const c = cookies();
  const headers: Record<string, string> = {};
  const token = SLUG.test(parts[0]) ? c.get(unlockCookie(parts[0]))?.value : undefined;
  const preview = c.get(PREVIEW_COOKIE)?.value;
  if (token) headers['X-Unlock-Token'] = token;
  if (preview) headers['X-Preview-Token'] = preview;

  try {
    const upstream = await fetch(`${BLOG_API_URL}/images/${parts.map(encodeURIComponent).join('/')}`, { headers, cache: 'no-store' });
    if (!upstream.ok || !upstream.body) return new Response('Not found', { status: 404 });
    return new Response(upstream.body, {
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') ?? 'application/octet-stream',
        // Images behind a password or preview must not land in shared caches.
        'Cache-Control': token || preview ? 'private, no-store' : 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Image service unavailable', { status: 502 });
  }
}
