import Link from 'next/link';

export default function BlogNotFound() {
  return (
    <div className="mx-auto max-w-page px-5 pb-24 pt-16 sm:px-8 md:pt-24">
      <h1 className="display text-[clamp(1.75rem,4vw,2.5rem)] leading-tight">Post not found</h1>
      <p className="mt-3 max-w-measure text-muted">It may have moved, or it isn&rsquo;t out yet.</p>
      <Link href="/blog" className="mt-8 inline-flex min-h-11 items-center text-signal underline-offset-4 hover:underline">
        See all posts
      </Link>
    </div>
  );
}
