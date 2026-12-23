import { NextResponse } from 'next/server';
import { PREVIEW_COOKIE } from '@/lib/blog';

export const dynamic = 'force-dynamic';

/**
 * Author preview: /api/blog/preview?token=<PREVIEW_TOKEN>&to=/blog/some-post turns it on,
 * /api/blog/preview?exit=1 turns it off. The token is only stored here; blog-service
 * checks it on every request, so a wrong token simply shows nothing extra.
 */
export function GET(request: Request) {
  const url = new URL(request.url);
  const to = url.searchParams.get('to') ?? '/blog';
  const target = /^\/blog(\/[a-z0-9/-]*)?$/.test(to) ? to : '/blog';
  // A relative Location keeps the reader on the host they came from.
  const res = new NextResponse(null, { status: 303, headers: { Location: target, 'Cache-Control': 'no-store' } });
  const token = url.searchParams.get('token');
  if (url.searchParams.has('exit') || !token) {
    res.cookies.set(PREVIEW_COOKIE, '', { path: '/blog', maxAge: 0 });
  } else {
    res.cookies.set(PREVIEW_COOKIE, token.slice(0, 200), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/blog',
      maxAge: 60 * 60 * 24 * 7,
    });
  }
  return res;
}
