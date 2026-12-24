'use client';

import Link from 'next/link';

// Unexpected errors anywhere outside /blog (which has its own error page).
export default function RootError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-page px-5 pb-24 pt-16 sm:px-8 md:pt-24">
      <h1 className="display text-[clamp(1.75rem,4vw,2.5rem)] leading-tight">This page didn&rsquo;t load</h1>
      <p className="mt-3 max-w-measure text-muted">Something went wrong on the server. Try again in a moment, or go back to the portfolio.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="min-h-11 rounded-md bg-signal px-4 font-medium text-bg hover:opacity-90">
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-md border border-line px-4 text-sm font-semibold transition-colors hover:border-signal hover:text-signal"
        >
          Portfolio
        </Link>
      </div>
    </div>
  );
}
