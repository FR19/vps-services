import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Image from 'next/image';
import {
  ArrowUpRight,
  ChevronDown,
  Award,
  Building2,
  Code2,
  Crosshair,
  Facebook,
  FileText,
  Github,
  GraduationCap,
  Instagram,
  Landmark,
  Linkedin,
  Medal,
  Radar,
  RadioTower,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import './portfolio.css';
import { awardStats, getCV, photoUrl, portraitUrls, splitTitle, yearOf } from '@/lib/cv';
import { aboutFacts } from '@/lib/portfolio';
import Motion from '@/components/portfolio/motion';
import Loader from '@/components/portfolio/loader';

// Rendered per request; the cv-service fetch itself is cached for 60s.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const cv = await getCV();
  if (!cv) return { title: { absolute: 'Fakhrur Razi' } };
  const name = `${cv.basic_info.first_name} ${cv.basic_info.last_name}`;
  return {
    title: { absolute: `${name}, ${cv.basic_info.headline}` },
    description: `Client work and competition results of ${name}, ${cv.basic_info.headline.toLowerCase()} from ${cv.basic_info.location}.`,
    openGraph: { title: name, type: 'profile', images: [photoUrl(cv)] },
  };
}

/** Icon for an anonymised client, picked from the words of its sector. */
function sectorIcon(sector: string): LucideIcon {
  const s = sector.toLowerCase();
  if (s.includes('telecom')) return RadioTower;
  if (s.includes('commerce')) return ShoppingCart;
  if (s.includes('mobile')) return Smartphone;
  if (s.includes('security') || s.includes('saas')) return ShieldCheck;
  if (s.includes('government')) return Landmark;
  if (s.includes('education')) return GraduationCap;
  return Building2;
}

function typeTone(type: string): string {
  const t = type.toLowerCase();
  if (t.includes('red team')) return 'red';
  if (t.includes('reverse')) return 'violet';
  return 'cyan';
}

const linkIcons: Record<string, LucideIcon> = { github: Github, linkedin: Linkedin, instagram: Instagram, facebook: Facebook };


// "What I do": the third card describes what I build and configure, not the tools.
const building = [
  'Websites and web applications',
  'Mobile apps',
  'Configuring network devices',
  'Linux servers and self-hosted services',
  'Containers and deployment pipelines',
  'Automated security checks and tooling',
];

function Heading({ id, kicker, title, children }: { id: string; kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div data-reveal className="pf-heading">
      <p className="pf-kicker">{kicker}</p>
      <h2 id={`${id}-title`} className="pf-h2">
        {title}
      </h2>
      {children && <div className="pf-heading-intro">{children}</div>}
    </div>
  );
}

export default async function HomePage() {
  const cv = await getCV();

  if (!cv) {
    return (
      <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
        <h1 className="display text-2xl">The portfolio couldn&apos;t be loaded</h1>
        <p className="mt-3 max-w-measure text-muted">
          The CV service didn&apos;t respond, so there is nothing to show yet. Reload the page in a minute, or read the{' '}
          <a href="/blog" className="text-signal underline underline-offset-4">
            blog
          </a>{' '}
          in the meantime.
        </p>
      </div>
    );
  }

  const info = cv.basic_info;
  const portraits = portraitUrls(cv);
  const heroPortrait = portraits[3] ?? portraits[0];
  const stats = cv.awards?.length ? awardStats(cv.awards) : null;
  const finals = (cv.awards ?? []).flatMap((y) => y.items).filter((a) => a.rank === 'finalist' || a.rank === 'honorable').length;
  const facts = aboutFacts(cv);
  const placed = (r: string) => (cv.awards ?? []).flatMap((y) => y.items).filter((a) => a.rank === r).length;
  // Podium order: 2nd, 1st, 3rd.
  const podium = [
    { rank: '2nd', count: placed('2'), tone: 'silver', icon: Medal },
    { rank: '1st', count: placed('1'), tone: 'gold', icon: Trophy },
    { rank: '3rd', count: placed('3'), tone: 'bronze', icon: Medal },
  ];
  const skills = cv.skills ?? [];

  // Years in security work: from the start of the longest-running current role.
  const currentStarts = (cv.experience ?? []).flatMap((c) => c.roles.filter((r) => r.current).map((r) => yearOf(r.start_date) ?? 0)).filter(Boolean);
  const since = currentStarts.length ? Math.min(...currentStarts) : null;
  const years = since ? new Date().getUTCFullYear() - since : 0;

  const chipNames = ['Red Teaming', 'Reverse Engineering', 'Binary Exploitation', 'Web Application Pentesting', 'Ghidra', 'pwntools', 'Go', 'Python', 'TypeScript', 'C/C++'];
  const chips = chipNames.filter((c) => skills.some((g) => g.items.includes(c)));

  const groups = [
    ...(skills[0] ? [{ title: skills[0].group, items: skills[0].items.filter((x) => !/\biot\b/i.test(x)), icon: Crosshair }] : []),
    ...(skills[1] ? [{ title: skills[1].group, items: skills[1].items, icon: Radar }] : []),
    { title: 'Building and running', items: building, icon: Code2 },
  ];

  const contacts = [
    { label: 'Résumé', href: '/cv', icon: FileText, rel: undefined },
    ...(cv.links ?? [])
      .filter((l) => linkIcons[l.icon])
      .map((l) => ({ label: l.label, href: l.url, icon: linkIcons[l.icon], rel: 'me noopener' })),
  ];

  return (
    <div className="pf">
      <Loader />
      <Motion />

      {/* Hero */}
      <header id="home" className="pf-hero" data-depth-root>
        <div aria-hidden className="pf-glow pf-glow-a" data-depth="40" />
        <div aria-hidden className="pf-glow pf-glow-b" data-depth="-30" />
        <div className="pf-hero-portrait">
          <div data-parallax="-0.12" className="h-full">
            <Image src={heroPortrait} alt={`Portrait of ${info.first_name} ${info.last_name}`} width={900} height={900} priority className="pf-hero-img" />
          </div>
        </div>

        <div className="pf-hero-text">
          <p className="pf-status">
            <span className="pf-status-dot" />
            {info.location}
          </p>
          <h1 className="pf-hero-title">
            <span className="pf-hero-name">
              {info.first_name} {info.last_name}, {info.headline}
            </span>
            {['I break in', 'so attackers', 'can’t.'].map((line, i) => (
              <span key={line} className="pf-line">
                <span style={{ '--i': i } as CSSProperties}>{line}</span>
              </span>
            ))}
          </h1>
          <p className="pf-hero-intro">
            I test the security side of systems, take part in red team engagements and reverse engineer apps and firmware.
            I have played CTFs since {stats?.first ?? 2014} and write up the challenges I solve.
          </p>
          <p className="pf-hero-actions">
            <a href="/cv" className="pf-cta">
              Open the résumé
              <span className="pf-cta-icon">
                <ArrowUpRight aria-hidden className="h-4 w-4" />
              </span>
            </a>
            <a href="/blog" className="pf-cta pf-cta-ghost">
              Read the write-ups
            </a>
          </p>
        </div>

        {/* Tells first-time visitors the page continues; hides once they scroll.
            Desktop: under the photo, clear of the text. Phones: in flow, after the buttons. */}
        <a href="#about" className="pf-scroll-cue" data-scroll-cue>
          <span>Scroll</span>
          <ChevronDown aria-hidden className="pf-scroll-cue-icon" strokeWidth={2} />
        </a>
      </header>

      {/* About: the years headline, then the facts. */}
      <section id="about" aria-labelledby="about-title" className="pf-section">
        {since && (
          <div className="pf-years" data-depth-root>
            <div aria-hidden className="pf-glow pf-glow-c" />
            <p className="pf-kicker" data-reveal>
              In security since {since}
            </p>
            <p className="pf-years-title" data-reveal>
              <span data-count={years}>{years}</span>+ years of
              <br />
              breaking things
              <br />
              on purpose
            </p>
            {chips.map((c, i) => (
              <span key={c} className={`pf-chip pf-chip-${i}`} data-depth={String(18 + (i % 4) * 14)}>
                {c}
              </span>
            ))}
          </div>
        )}

        <div className="pf-about mx-auto max-w-page px-5 sm:px-8">
          <div className="pf-about-photo" data-reveal>
            <div data-parallax="0.08">
              <Image src={photoUrl(cv)} alt="" width={640} height={640} className="pf-about-img" />
            </div>
          </div>
          <div>
            <h2 id="about-title" className="pf-h2" data-reveal>
              About
            </h2>
            <ol className="pf-facts" data-progress>
              <span aria-hidden className="pf-facts-line" />
              {facts.map((f, i) => (
                <li key={f} data-reveal className="pf-fact" style={{ '--i': i % 3 } as CSSProperties}>
                  <span className="pf-fact-num">{i + 1}</span>
                  <p>{f}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Work */}
      {cv.engagements && cv.engagements.length > 0 && (
        <section id="work" aria-labelledby="work-title" className="pf-section mx-auto max-w-page px-5 sm:px-8">
          <Heading id="work" kicker="Clients stay anonymous" title="Experience">
            Engagements filed by sector and scope. Most of them were with Security Research Labs and Autobahn Security.
          </Heading>
          <ul className="pf-work">
            {cv.engagements.map((e, i) => {
              const [sector, region] = splitTitle(e.sector);
              const Icon = sectorIcon(e.sector);
              const scope = (e.scope ?? []).filter((s) => s.toLowerCase() !== e.type.toLowerCase());
              return (
                <li key={e.sector + e.type} data-reveal style={{ '--i': i % 3 } as CSSProperties} className={i === 0 || i === 3 ? 'pf-work-wide' : ''}>
                  <article data-tilt className={`pf-card pf-tone-${typeTone(e.type)}`}>
                    <div className="pf-card-art">
                      <Icon aria-hidden className="pf-card-icon" strokeWidth={1.25} />
                      <span className="pf-card-type">{e.type}</span>
                      {region && <span className="pf-card-region">{region}</span>}
                    </div>
                    <div className="pf-card-body">
                      <h3 className="pf-card-title">{sector}</h3>
                      <p className="pf-card-text">{e.summary}</p>
                      <p className="pf-card-meta">
                        {scope.length > 0 && <span>{scope.join(', ')}</span>}
                        {e.via && <span>With {e.via}</span>}
                      </p>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Competitions: the totals only; the full list lives in the résumé. */}
      {stats && (
        <section id="competitions" aria-labelledby="competitions-title" className="pf-section pf-comp">
          <div aria-hidden className="pf-glow pf-glow-d" />
          <div className="pf-comp-inner mx-auto max-w-page px-5 sm:px-8">
            <Heading id="competitions" kicker="CTF and network security" title="Competitions">
              National CTF and network security competitions in Indonesia, from {stats.first} to {stats.last}.{' '}
              <a href="/cv#awards" className="pf-text-link">
                See every result in the résumé
              </a>
            </Heading>
            <div className="pf-podium-wrap" data-reveal>
              <ol className="pf-podium" aria-label={`${stats.podiums} podium finishes`}>
                {podium.map((p) => {
                  const Icon = p.icon;
                  return (
                    <li key={p.rank} className={`pf-step pf-step-${p.tone}`}>
                      <Icon aria-hidden className="pf-step-icon" strokeWidth={1.6} />
                      <span className="pf-step-count" data-count={p.count}>
                        {p.count}
                      </span>
                      <span className="pf-step-label">{p.rank} place</span>
                      <span aria-hidden className="pf-step-block">
                        {p.rank.slice(0, 1)}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <p className="pf-finals">
                <Award aria-hidden className="h-5 w-5 flex-none text-glow" strokeWidth={1.8} />
                <span>
                  <strong data-count={finals}>{finals}</strong> more finals and honorable mentions
                </span>
              </p>
            </div>
          </div>
        </section>
      )}

      {/* What I do */}
      <section id="skills" aria-labelledby="skills-title" className="pf-section mx-auto max-w-page px-5 sm:px-8">
        <Heading id="skills" kicker="How I can help" title="What I do" />
        <ul className="pf-services">
          {groups.map((g, i) => {
            const Icon = g.icon;
            return (
              <li key={g.title} data-reveal style={{ '--i': i } as CSSProperties} className="pf-service">
                <span className="pf-service-icon">
                  <Icon aria-hidden className="h-6 w-6" strokeWidth={1.6} />
                </span>
                <h3 className="pf-service-title">{g.title}</h3>
                <ul className="pf-service-list">
                  {g.items.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Contact: one compact row */}
      <section id="contact" aria-labelledby="contact-title" className="pf-contact">
        <div aria-hidden className="pf-glow pf-glow-e" />
        <div className="pf-contact-inner mx-auto max-w-page px-5 sm:px-8" data-reveal>
          <div>
            <p className="pf-kicker">Get in touch</p>
            <h2 id="contact-title" className="pf-contact-title">
              Let&apos;s talk security.
            </h2>
          </div>
          <ul className="pf-contact-icons">
            {contacts.map((c) => {
              const Icon = c.icon;
              return (
                <li key={c.href}>
                  <a href={c.href} rel={c.rel} aria-label={c.label} title={c.label} className="pf-icon-link">
                    <Icon aria-hidden className="h-5 w-5" strokeWidth={1.8} />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
