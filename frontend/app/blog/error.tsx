'use client';

// Shown when blog-service can't be reached. The CV doesn't depend on it.
export default function BlogError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-page px-5 pb-24 pt-16 sm:px-8 md:pt-24">
      <h1 className="display text-[clamp(1.75rem,4vw,2.5rem)] leading-tight">The blog is not available right now</h1>
      <p className="mt-3 max-w-measure text-muted">The posts could not be loaded. Try again in a moment.</p>
      <button type="button" onClick={reset} className="mt-8 min-h-11 rounded-md bg-signal px-4 py-2 font-medium text-bg hover:opacity-90">
        Try again
      </button>
    </div>
  );
}
