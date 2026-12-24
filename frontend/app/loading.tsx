// Shown while a server-rendered page waits on cv-service (the home page and /cv).
// Static text, no spinner: it is usually on screen for a split second.
export default function Loading() {
  return (
    <div role="status" className="mx-auto min-h-[70svh] max-w-page px-5 pt-24 text-muted sm:px-8">
      Loading…
    </div>
  );
}
