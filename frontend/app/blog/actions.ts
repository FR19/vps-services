'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { INDEX_COOKIE, SLUG, unlock, unlockCookie } from '@/lib/blog';

export type UnlockState = { error?: string };

/**
 * Checks a password with blog-service and, if right, stores the token it returns in an
 * HttpOnly cookie scoped to /blog. slug is the post, or '' for the hidden list.
 */
export async function unlockAction(slug: string, _prev: UnlockState, form: FormData): Promise<UnlockState> {
  const password = String(form.get('password') ?? '');
  if (!password) return { error: 'Enter the password.' };
  if (slug !== '' && !SLUG.test(slug)) return { error: 'This page no longer exists.' };

  const result = await unlock(slug || undefined, password);
  if (!result.ok) return { error: result.error };

  cookies().set(slug ? unlockCookie(slug) : INDEX_COOKIE, result.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/blog',
    expires: new Date(result.expires),
  });
  redirect(slug ? `/blog/${slug}` : '/blog/private');
}
