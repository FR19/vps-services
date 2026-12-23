import { ExternalLink } from 'lucide-react';
import type { Certification, Education, Language, Project, SkillGroup } from '@/lib/cv';
import { Section } from './section';

/** Certifications and skills share a row on wide screens. */
export function CertsAndSkills({ certs, groups }: { certs: Certification[]; groups: SkillGroup[] }) {
  return (
    <div className="grid gap-x-16 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] print:grid-cols-[14rem_1fr] print:gap-x-8">
      {certs.length > 0 && (
        <Section id="certifications" title="Certified">
          <ul className="space-y-4 print:space-y-1.5">
            {certs.map((c) => (
              <li
                key={c.name}
                className="rounded-xl border border-line bg-surface p-5 print:rounded-none print:border-0 print:p-0"
              >
                <p className="display text-2xl text-signal print:text-lg">{c.short ?? c.name}</p>
                <p className="mt-1 font-semibold leading-snug">{c.name}</p>
                <p className="text-sm text-muted">
                  {c.issuer}, {c.date}
                </p>
                {c.credential && <p className="mt-1 text-xs text-muted">Credential {c.credential}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {groups.length > 0 && (
        <Section id="skills" title="Skills">
          <dl className="space-y-6 print:space-y-1.5">
            {groups.map((g) => (
              <div key={g.group}>
                <dt className="text-sm font-semibold text-muted">{g.group}</dt>
                <dd className="mt-2 print:mt-0">
                  <ul className="flex flex-wrap gap-2 print:hidden">
                    {g.items.map((s) => (
                      <li
                        key={s}
                        className="rounded-md bg-surface px-2.5 py-1 text-sm ring-1 ring-inset ring-line transition-colors hover:text-signal hover:ring-signal/60"
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                  <p className="hidden print:block">{g.items.join(', ')}</p>
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
    </div>
  );
}

export function Projects({ projects }: { projects: Project[] }) {
  return (
    <Section id="projects" title="Projects" revealChildren={false}>
      <ul className="grid gap-x-12 gap-y-10 md:grid-cols-2 print:gap-x-6 print:gap-y-2">
        {projects.map((p, index) => {
          const href = p.link ?? p.repo;
          return (
            <li
              key={p.name}
              data-reveal
              style={{ '--i': index % 2 } as React.CSSProperties}
              className="print-avoid-break border-t-2 border-signal/70 pt-4 print:border-t print:pt-1"
            >
              <h3 className="text-lg font-bold print:text-base">
                {href ? (
                  <a href={href} className="inline-flex items-center gap-2 hover:text-signal">
                    {p.name}
                    <ExternalLink aria-hidden className="h-4 w-4 text-muted print:hidden" />
                  </a>
                ) : (
                  p.name
                )}
              </h3>
              <p className="mt-2 text-fg/80 print:mt-0.5">{p.description}</p>
              {p.technologies && <p className="mt-3 text-sm text-muted print:mt-0.5">{p.technologies.join(', ')}</p>}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function EducationAndLanguages({ education, languages }: { education: Education[]; languages: Language[] }) {
  return (
    <Section id="education" title="Education">
      <ul className="grid gap-6 md:grid-cols-3 print:grid-cols-3 print:gap-3">
        {education.map((e) => (
          <li key={e.school}>
            <p className="text-sm text-muted">
              {e.start_date} – {e.end_date}
            </p>
            <p className="mt-1 font-semibold leading-snug">{e.school}</p>
            <p className="text-sm text-fg/80">
              {e.degree}, {e.field}
            </p>
          </li>
        ))}
        {languages.length > 0 && (
          <li>
            <p className="text-sm text-muted">Languages</p>
            <ul className="mt-1">
              {languages.map((l) => (
                <li key={l.name}>
                  <span className="font-semibold">{l.name}</span>
                  <span className="text-sm text-muted">, {l.level.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </li>
        )}
      </ul>
    </Section>
  );
}
