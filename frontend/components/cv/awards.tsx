import type { CSSProperties } from 'react';
import { type Award, type AwardYear, type Rank, awardStats, splitTitle } from '@/lib/cv';
import { Section } from './section';

const rankOrder: Record<Rank, number> = {
  '1': 0,
  '2': 1,
  '3': 2,
  honorable: 3,
  finalist: 4,
};

const rankInfo: Record<Rank, { label: string; short: string; badge: string }> = {
  '1': {
    label: '1st place',
    short: '1st',
    badge: 'bg-medal-gold text-bg',
  },
  '2': {
    label: '2nd place',
    short: '2nd',
    badge: 'bg-medal-silver text-bg',
  },
  '3': {
    label: '3rd place',
    short: '3rd',
    badge: 'bg-medal-bronze text-bg',
  },
  finalist: {
    label: 'Finalist',
    short: 'Finalist',
    badge: 'ring-1 ring-inset ring-line text-muted',
  },
  honorable: {
    label: 'Honorable mention',
    short: 'Honorable',
    badge: 'ring-1 ring-inset ring-line text-muted',
  },
};

const isPodium = (a: Award) => a.rank === '1' || a.rank === '2' || a.rank === '3';

type Placed = { award: Award; year: number };

/** Podium steps, drawn in 2nd / 1st / 3rd order. Heights only apply side by side (md+). */
const steps: { rank: '1' | '2' | '3'; numeral: string; color: string; height: string; order: string; delay: number }[] = [
  { rank: '2', numeral: '2', color: '--silver', height: 'md:h-28', order: 'order-2 md:order-1', delay: 1 },
  { rank: '1', numeral: '1', color: '--gold', height: 'md:h-40', order: 'order-1 md:order-2', delay: 2 },
  { rank: '3', numeral: '3', color: '--bronze', height: 'md:h-20', order: 'order-3', delay: 0 },
];

/** Podium finishes standing on their step. The step rises when the section comes into view. */
function Podium({ podiums }: { podiums: Placed[] }) {
  return (
    <div className="podium no-print grid items-end gap-x-4 gap-y-10 md:grid-cols-3 md:border-b md:border-line">
      {steps.map((step) => {
        const placed = podiums.filter((p) => p.award.rank === step.rank);
        if (placed.length === 0) return null;
        return (
          <div
            key={step.rank}
            className={`podium-col flex flex-col-reverse md:flex-col ${step.order}`}
            style={{ '--metal': `var(${step.color})`, '--d': step.delay } as CSSProperties}
          >
            <ul className="podium-entries space-y-2">
              {placed.map(({ award, year }, k) => {
                const [title, detail] = splitTitle(award.title);
                return (
                  <li
                    key={year + award.title}
                    className="podium-entry rounded-lg border border-line bg-surface px-3.5 py-2.5"
                    style={{ '--k': placed.length - k } as CSSProperties}
                  >
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold leading-snug">{title}</span>
                      <span className="shrink-0 text-xs font-semibold text-[rgb(var(--metal))]">{year}</span>
                    </p>
                    {detail && <p className="mt-0.5 text-xs leading-snug text-muted">{detail}</p>}
                  </li>
                );
              })}
            </ul>
            <div
              className={`podium-step mb-3 flex items-center justify-between gap-3 rounded-xl border-t-2 md:mb-0 md:mt-3 md:rounded-b-none border-[rgb(var(--metal))] bg-[linear-gradient(to_bottom,rgb(var(--metal)/0.22),rgb(var(--metal)/0.03))] px-4 py-3 md:items-start ${step.height}`}
            >
              <span className="display text-5xl leading-none text-[rgb(var(--metal))] md:text-6xl">{step.numeral}</span>
              <span className="text-sm text-muted md:pt-1.5">
                {rankInfo[step.rank].label}, {placed.length}&times;
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** "Cyber Jawara 2019", "COMPFEST XII CTF", "Wreck-IT 2.0" -> the series name. */
function seriesOf(title: string): string {
  const words = splitTitle(title)[0].split(' ');
  const edition = /^(\d{2,4}|\d+(\.\d+)?|[IVXLC]+)$/;
  const cut = words.findIndex((w, k) => k > 0 && edition.test(w));
  return cut > 0 ? words.slice(0, cut).join(' ') : words.join(' ');
}

/** Finals and honorable mentions grouped by competition series, biggest series first. */
function groupBySeries(others: Placed[]): [string, Placed[]][] {
  const series = new Map<string, Placed[]>();
  for (const p of [...others].sort((a, b) => a.year - b.year)) {
    const name = seriesOf(p.award.title);
    series.set(name, [...(series.get(name) ?? []), p]);
  }
  return Array.from(series.entries()).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

/** Finals and honorable mentions, grouped by competition series. */
function Finals({ others }: { others: Placed[] }) {
  const groups = groupBySeries(others);

  return (
    <div className="no-print mt-14">
      <h3 className="text-sm font-semibold text-muted">Also reached the finals of</h3>
      <ul className="mt-4 grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map(([name, entries]) => (
          <li key={name} className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 border-t border-line pt-3">
            <span className="font-semibold">{name}</span>
            <span className="flex flex-wrap gap-1.5">
              {entries.map(({ award, year }) => (
                <span
                  key={year + award.title}
                  title={award.title}
                  className="rounded-full border border-line px-2 py-0.5 text-xs text-muted"
                >
                  {year}
                  {award.rank === 'honorable' && <span className="text-fg/80"> · honorable mention</span>}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ResultList({ items }: { items: { award: Award; year: number }[] }) {
  return (
    <ul className="gap-x-10 md:columns-2 [&>li]:mb-3 print:[&>li]:mb-0.5">
      {items.map(({ award, year }) => {
        const [title, detail] = splitTitle(award.title);
        const info = rankInfo[award.rank];
        return (
          <li key={year + award.title} className="flex break-inside-avoid items-baseline gap-3">
            <span
              className={`inline-flex w-[4.5rem] shrink-0 justify-center rounded px-1.5 py-0.5 text-xs font-bold ${info.badge}`}
            >
              {info.short}
            </span>
            <p className="leading-snug">
              <span className="font-semibold">{title}</span>
              {detail && <span className="text-muted">, {detail}</span>}
              <span className="ml-2 text-sm text-muted">{year}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export default function Awards({ awards }: { awards: AwardYear[] }) {
  const stats = awardStats(awards);
  const all = [...awards]
    .sort((a, b) => b.year - a.year)
    .flatMap((y) =>
      [...y.items].sort((a, b) => rankOrder[a.rank] - rankOrder[b.rank]).map((award) => ({ award, year: y.year })),
    );
  const podiums = all.filter((x) => isPodium(x.award));
  const others = all.filter((x) => !isPodium(x.award));

  return (
    <Section
      id="awards"
      title="Competitions"
      intro={`${stats.podiums} podium finishes, ${stats.wins} of them wins, between ${stats.first} and ${stats.last}. Mostly CTF and network security competitions in Indonesia.`}
    >
      <Podium podiums={podiums} />
      {others.length > 0 && <Finals others={others} />}

      {/* Print keeps the compact lists. */}
      <div className="hidden print:block">
        <ResultList items={podiums} />
        {others.length > 0 && (
          <>
            <p className="mt-2">
              <span className="font-semibold">Also reached the finals of </span>
              {groupBySeries(others).map(([name, entries], k) => (
                <span key={name}>
                  {k > 0 && '; '}
                  <span className="font-semibold">{name}</span>{' '}
                  {entries
                    .map(({ award, year }) => (award.rank === 'honorable' ? `${year} (honorable mention)` : year))
                    .join(', ')}
                </span>
              ))}
              .
            </p>
          </>
        )}
      </div>
    </Section>
  );
}
