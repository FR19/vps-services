// Shown while blog-service answers. Sized like the top of the list page so nothing jumps.
export default function BlogLoading() {
  return (
    <div role="status" className="mx-auto min-h-[70svh] max-w-page px-5 pb-24 pt-12 sm:px-8 md:pt-16">
      <p className="display text-[clamp(2.25rem,5.5vw,4rem)] leading-none text-fg/30">Blog</p>
      <p className="mt-4 text-lg text-muted">Loading posts…</p>
    </div>
  );
}
