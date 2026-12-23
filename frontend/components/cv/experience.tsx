import { type Company, formatRange, yearOf } from '@/lib/cv';
import { Section } from './section';

function companySpan(company: Company): string {
  const starts = company.roles.map((r) => yearOf(r.start_date)).filter(Boolean) as number[];
  const ends = company.roles.map((r) => yearOf(r.end_date)).filter(Boolean) as number[];
  const from = Math.min(...starts);
  if (company.roles.some((r) => r.current)) return `${from} – now`;
  const to = Math.max(...ends, from);
  return to === from ? String(from) : `${from} – ${to}`;
}

export default function Experience({ companies }: { companies: Company[] }) {
  return (
    <Section id="experience" title="Experience">
      <div className="relative md:ml-[11rem] print:ml-[7.5rem]">
        <span aria-hidden className="timeline-line absolute bottom-2 left-0 top-2 w-px bg-line" />
        <ol className="space-y-12 pl-8 print:space-y-3 print:pl-5">
          {companies.map((company) => {
            const current = company.roles.some((r) => r.current);
            return (
              <li key={company.company} className="relative">
                <span
                  aria-hidden
                  className={`absolute -left-[2.35rem] top-2 h-3 w-3 rounded-full ring-4 ring-bg print:-left-[1.6rem] ${current ? 'pulse bg-signal' : 'bg-line'}`}
                />
                <p className="text-sm font-medium text-muted md:absolute md:-left-[13rem] md:top-1 md:w-[10rem] md:text-right print:-left-[8.5rem] print:w-[6.5rem]">
                  {companySpan(company)}
                </p>
                <h3 className="text-xl font-bold print:text-lg">{company.company}</h3>
                {company.location && <p className="text-sm text-muted">{company.location}</p>}

                <ol className="mt-4 space-y-5 print:mt-1.5 print:space-y-1.5">
                  {company.roles.map((role) => (
                    <li key={role.title + role.start_date} className="print-avoid-break">
                      <p className="flex flex-wrap items-baseline gap-x-3">
                        <span className="font-semibold text-fg">{role.title}</span>
                        <span className="text-sm text-muted">
                          {formatRange(role.start_date, role.end_date, role.current)}
                        </span>
                      </p>
                      {role.highlights && role.highlights.length > 0 && (
                        <ul className="mt-2 max-w-measure space-y-1.5 text-fg/80 print:mt-0.5 print:max-w-none print:space-y-0">
                          {role.highlights.map((h) => (
                            <li key={h} className="flex gap-3">
                              <span aria-hidden className="mt-[0.7em] h-1 w-1 shrink-0 rounded-full bg-signal" />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ol>
      </div>
    </Section>
  );
}
