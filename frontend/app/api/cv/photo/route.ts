import { CV_API_URL } from '@/lib/cv';

// Never prerender at build time: cv-service is only reachable at runtime.
export const dynamic = 'force-dynamic';

const VERSION = /^[0-9a-f]{1,32}$/;

/**
 * Proxies the profile photo from cv-service so the service itself stays internal.
 * The page links to /api/cv/photo?v=<photo_version>: a new photo gets a new URL,
 * so a versioned response can be cached forever by browsers and next/image.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const v = params.get('v') ?? '';
  const i = params.get('i') ?? '0';
  if (!/^\d{1,2}$/.test(i)) {
    return new Response('Bad portrait index', { status: 400 });
  }
  const versioned = VERSION.test(v);
  const query = new URLSearchParams({ i, ...(versioned ? { v } : {}) });
  const upstreamUrl = `${CV_API_URL}/cv/photo?${query}`;

  try {
    const upstream = await fetch(upstreamUrl, versioned ? { cache: 'force-cache' } : { cache: 'no-store' });
    if (!upstream.ok || !upstream.body) {
      return new Response('Photo not found', { status: 404 });
    }
    return new Response(upstream.body, {
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') ?? 'application/octet-stream',
        'Cache-Control': upstream.headers.get('Cache-Control') ?? 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Photo service unavailable', { status: 502 });
  }
}
