import type { CSSProperties } from 'react';
import { type Engagement, splitTitle } from '@/lib/cv';
import { Section } from './section';

function typeStyle(type: string): { badge: string; glow: string } {
  const t = type.toLowerCase();
  if (t.includes('red team'))
    return {
      badge: 'text-redteam bg-redteam/10 ring-redteam/30',
      glow: 'var(--redteam)',
    };
  if (t.includes('reverse'))
    return {
      badge: 'text-reverse bg-reverse/10 ring-reverse/30',
      glow: 'var(--reverse)',
    };
  return {
    badge: 'text-signal bg-signal/10 ring-signal/30',
    glow: 'var(--signal)',
  };
}

export default function Engagements({ engagements }: { engagements: Engagement[] }) {
  return (
    <Section
      id="engagements"
      title="Engagements"
      intro="A selection of offensive work. Clients stay anonymous, so each one is listed by sector and scope."
      revealChildren={false}
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-2">
        {engagements.map((e, index) => {
          const [sector, region] = splitTitle(e.sector);
          const scope = (e.scope ?? []).filter((s) => s.toLowerCase() !== e.type.toLowerCase());
          const style = typeStyle(e.type);
          return (
            <li
              key={e.sector + e.type}
              data-reveal
              data-spotlight
              style={{ '--i': index % 3, '--glow': style.glow } as CSSProperties}
              className="card print-avoid-break flex flex-col rounded-xl border border-line bg-surface p-5 transition-colors hover:border-fg/25 print:rounded-none print:border-0 print:border-t print:p-0 print:pt-1.5"
            >
              <span
                className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset print:px-0 print:ring-0 ${style.badge}`}
              >
                {e.type}
              </span>
              <h3 className="mt-3 text-lg font-bold leading-snug print:mt-0.5 print:text-base">{sector}</h3>
              {region && <p className="text-sm text-muted">{region}</p>}
              <p className="mt-3 text-sm leading-relaxed text-fg/80 print:mt-0.5">{e.summary}</p>
              {(scope.length > 0 || e.via) && (
                <div className="mt-auto pt-4 text-xs text-muted print:hidden">
                  {scope.length > 0 && <p>{scope.join(', ')}</p>}
                  {e.via && <p>With {e.via}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
