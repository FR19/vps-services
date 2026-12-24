import Link from 'next/link';
import { isPreview } from '@/lib/blog';

// Every blog page asks blog-service per request: what a reader may see depends on the
// time (scheduled posts) and on their cookies (passwords, author preview).
export const dynamic = 'force-dynamic';

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {isPreview() && (
        <div className="border-b border-reverse/40 bg-reverse/10 text-sm text-reverse">
          <p className="mx-auto max-w-page px-5 py-2 sm:px-8">
            Preview is on: drafts, scheduled and private posts are visible to you.{' '}
            <Link href="/api/blog/preview?exit=1" prefetch={false} className="hit font-medium underline underline-offset-4">
              Turn it off
            </Link>
          </p>
        </div>
      )}
      {children}
    </>
  );
}
