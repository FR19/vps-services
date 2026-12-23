import type { ReactNode } from 'react';

export function Section({
  id,
  title,
  intro,
  children,
  className = '',
  revealChildren = true,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Set false when the children reveal themselves (e.g. staggered cards). */
  revealChildren?: boolean;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`mt-20 scroll-mt-32 print:mt-5 ${className}`}>
      <div data-reveal className="print-keep-with-next">
        <div className="flex items-end gap-6">
          <h2 id={`${id}-title`} className="display shrink-0 text-2xl print:text-xl">
            {title}
          </h2>
          <span aria-hidden className="mb-2 h-px flex-1 bg-line" />
        </div>
        {intro && <p className="mt-3 max-w-measure text-muted">{intro}</p>}
      </div>
      <div {...(revealChildren ? { 'data-reveal': '' } : {})} className="mt-8 print:mt-3">
        {children}
      </div>
    </section>
  );
}
