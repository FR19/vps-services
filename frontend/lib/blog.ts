// Server-side client for blog-service (services/blog-go). The service is cluster-internal;
// pages call it on every request and pass on what it needs to know about the reader:
// their IP (password rate limit), unlock tokens and the author's preview token.
import { cookies, headers } from 'next/headers';

export const BLOG_API_URL = process.env.BLOG_API_URL ?? 'http://localhost:8090';

export const PREVIEW_COOKIE = 'blog_preview';
const INDEX_SCOPE = '_index';
export const unlockCookie = (scope: string) => `blog_unlock_${scope}`;
export const INDEX_COOKIE = unlockCookie(INDEX_SCOPE);

export interface Summary {
  slug: string;
  title: string;
  description?: string;
  date: string;
  publishAt?: string;
  author: string;
  series?: string;
  seriesSlug?: string;
  part?: number;
  event?: string;
  category?: string;
  difficulty?: string;
  points?: number;
  solves?: number;
  tags: string[];
  readingMinutes: number;
  private?: boolean;
  status: 'published' | 'scheduled' | 'draft';
}

export interface PostLink {
  slug: string;
  title: string;
  part?: number;
}

export interface Post extends Summary {
  body: string;
  seriesNav?: {
    name: string;
    slug: string;
    part?: number;
    total: number;
    prev?: PostLink;
    next?: PostLink;
  };
}

export interface Series {
  name: string;
  slug: string;
  total: number;
  posts: Summary[];
  upcoming: { title: string; part?: number; publishAt: string }[];
}

export type Result<T> = { kind: 'ok'; data: T } | { kind: 'locked' } | { kind: 'missing' };

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The reader's IP as Traefik saw it, for the password rate limit. */
export function clientIP(): string {
  const h = headers();
  return h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',').pop()?.trim() ?? '';
}

export function isPreview(): boolean {
  return Boolean(cookies().get(PREVIEW_COOKIE)?.value);
}

function readerHeaders(unlockScope?: string): Record<string, string> {
  const c = cookies();
  const h: Record<string, string> = {};
  const preview = c.get(PREVIEW_COOKIE)?.value;
  if (preview) h['X-Preview-Token'] = preview;
  const token = unlockScope ? c.get(unlockCookie(unlockScope))?.value : undefined;
  if (token) h['X-Unlock-Token'] = token;
  const ip = clientIP();
  if (ip) h['X-Client-IP'] = ip;
  return h;
}

async function call<T>(path: string, unlockScope?: string): Promise<Result<T>> {
  const res = await fetch(`${BLOG_API_URL}${path}`, { headers: readerHeaders(unlockScope), cache: 'no-store' });
  if (res.status === 404) return { kind: 'missing' };
  if (res.status === 403) return { kind: 'locked' };
  if (!res.ok) throw new Error(`blog-service ${path}: ${res.status}`);
  return { kind: 'ok', data: (await res.json()) as T };
}

export async function getPosts(): Promise<Summary[]> {
  const r = await call<{ posts: Summary[] }>('/posts');
  return r.kind === 'ok' ? r.data.posts : [];
}

export const getPost = (slug: string) => call<Post>(`/posts/${slug}`, slug);
export const getSeries = (slug: string) => call<Series>(`/series/${slug}`);
export const getPrivate = () => call<{ posts: Summary[] }>('/private', INDEX_SCOPE);

export type UnlockResult = { ok: true; token: string; expires: string } | { ok: false; error: string };

/** Sends a password to blog-service. scope is a post slug, or undefined for the hidden list. */
export async function unlock(slug: string | undefined, password: string): Promise<UnlockResult> {
  const path = slug ? `/posts/${slug}/unlock` : '/private/unlock';
  const res = await fetch(`${BLOG_API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...readerHeaders() },
    body: JSON.stringify({ password }),
    cache: 'no-store',
  });
  if (res.ok) {
    const { token, expires } = (await res.json()) as { token: string; expires: string };
    return { ok: true, token, expires };
  }
  if (res.status === 401) return { ok: false, error: 'That password is not right.' };
  if (res.status === 429) {
    const minutes = Math.max(1, Math.ceil(Number(res.headers.get('Retry-After') ?? 60) / 60));
    return { ok: false, error: `Too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }
  if (res.status === 404) return { ok: false, error: 'This page no longer exists.' };
  return { ok: false, error: 'Something went wrong. Try again in a moment.' };
}

// ---- display helpers ----

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const DAY_JKT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });

/** "14 March 2021" from YYYY-MM-DD. */
export const formatDate = (ymd: string) => DAY.format(new Date(`${ymd}T00:00:00Z`));
/** Release day of a scheduled post, in the author's time zone (WIB). */
export const formatRelease = (iso: string) => DAY_JKT.format(new Date(iso));

/** "The List: overflowing a stack array" -> ["The List", "Overflowing a stack array"]. */
export function splitTitle(title: string): [string, string] {
  const [name, sub = ''] = title.split(/:\s(.+)/);
  return [name, sub && sub[0].toUpperCase() + sub.slice(1)];
}
