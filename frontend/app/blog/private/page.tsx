import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { unlockAction } from '@/app/blog/actions';
import { UnlockForm } from '@/components/post/unlock-form';
import { formatDate, getPrivate, splitTitle } from '@/lib/blog';

// Unlisted: not linked from anywhere, kept out of search engines, and behind its own
// password so even the titles stay hidden. Each post still asks for its own password.
export const metadata: Metadata = { title: 'Private', robots: { index: false, follow: false } };

export default async function PrivatePage() {
  const r = await getPrivate();
  if (r.kind === 'missing') notFound();
  if (r.kind === 'locked') {
    return <UnlockForm action={unlockAction.bind(null, '')} title="Private" hint="Enter the password to see this page." />;
  }
  const posts = r.data.posts;
  return (
    <div className="mx-auto max-w-page px-5 pb-24 pt-12 sm:px-8 md:pt-16">
      <h1 className="display text-[clamp(2.25rem,5.5vw,4rem)] leading-none">Private posts</h1>
      <p className="mt-4 max-w-measure text-muted">Each post asks for its own password.</p>
      {posts.length === 0 ? (
        <p className="mt-10 text-muted">No private posts yet.</p>
      ) : (
        <ul className="mt-10 divide-y divide-line/70 border-y border-line/70">
          {posts.map((p) => {
            const [name, sub] = splitTitle(p.title);
            return (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className="group grid gap-1 py-4 md:grid-cols-[14rem_1fr_auto] md:items-baseline md:gap-6">
                  <span className="font-semibold text-fg group-hover:text-signal">{name}</span>
                  <span className="text-muted">{sub}</span>
                  <span className="text-sm text-muted">{formatDate(p.date)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
