import type { CSSProperties } from 'react';
import { ChevronDown, Facebook, Github, Globe, Instagram, Linkedin, MapPin, type LucideIcon } from 'lucide-react';
import { type CV, portraitUrls } from '@/lib/cv';
import Portraits from './portraits';
import PrintButton from './print-button';

const icons: Record<string, LucideIcon> = {
  github: Github,
  linkedin: Linkedin,
  globe: Globe,
  instagram: Instagram,
  facebook: Facebook,
};

/** Each letter rises in on load, staggered. Screen readers get the plain name. */
function RisingName({ first, last }: { first: string; last: string }) {
  let i = 0;
  const word = (w: string) => (
    <span className="block overflow-hidden pb-[0.06em] print:mr-[0.25em] print:inline-block">
      {Array.from(w).map((ch, k) => (
        <span key={k} className="letter" style={{ '--i': i++ } as CSSProperties}>
          {ch}
        </span>
      ))}
    </span>
  );
  return (
    <h1
      aria-label={`${first} ${last}`}
      className="display mt-2 text-[clamp(2.75rem,7vw,5.25rem)] leading-[0.9] print:text-[30pt]"
    >
      <span aria-hidden>
        {word(first)}
        {word(last)}
      </span>
    </h1>
  );
}

export default function Hero({ cv }: { cv: CV }) {
  const { basic_info: info } = cv;
  const name = `${info.first_name} ${info.last_name}`;

  return (
    <header
      data-spotlight
      className="hero relative grid items-center gap-10 pt-8 md:min-h-[calc(100svh-3.5rem)] md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] md:content-center md:py-16 print:min-h-0 print:grid-cols-[1fr_38mm] print:gap-6 print:py-0"
    >
      {/* Full-bleed dot grid that lights up around the cursor. */}
      <div
        aria-hidden
        className="hero-grid no-print pointer-events-none absolute inset-y-[-4rem] left-1/2 -z-10 w-screen -translate-x-1/2"
      />

      <div className="hero-in order-2 text-center md:order-1 md:text-left">
        <p className="text-lg font-medium text-signal">{info.headline}</p>
        <RisingName first={info.first_name} last={info.last_name} />

        {info.roles && info.roles.length > 0 && (
          <ul className="mt-5 flex flex-wrap justify-center gap-2 md:justify-start print:mt-3">
            {info.roles.map((r) => (
              <li key={r} className="rounded-full border border-line bg-bg/60 px-3 py-1 text-sm text-fg/90">
                {r}
              </li>
            ))}
            <li className="inline-flex items-center gap-1.5 px-2 py-1 text-sm text-muted">
              <MapPin aria-hidden className="h-4 w-4" />
              {info.location}
            </li>
          </ul>
        )}

        <p className="mt-5 max-w-measure text-left text-base leading-relaxed text-fg/85 sm:text-[1.0625rem] print:mt-3 print:max-w-none print:text-base">
          {cv.summary}
        </p>

        <div className="no-print mt-7 flex flex-wrap items-center justify-center gap-3 md:justify-start">
          <PrintButton />
          <a
            href="/blog"
            className="inline-flex min-h-11 items-center rounded-md border border-line bg-bg/60 px-5 py-2.5 text-sm font-semibold transition-colors hover:border-signal hover:text-signal"
          >
            Read my CTF write-ups
          </a>
        </div>

        {cv.links && cv.links.length > 0 && (
          <ul className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm md:justify-start print:mt-3 print:gap-x-4 print:gap-y-0.5">
            {cv.links.map((link) => {
              const Icon = icons[link.icon] ?? Globe;
              return (
                <li key={link.url}>
                  <a
                    href={link.url}
                    rel="me noopener"
                    className="print-url hit inline-flex items-center gap-2 text-muted transition-colors hover:text-signal"
                    data-url={link.url.replace(/^https:\/\/(www\.)?/, '')}
                  >
                    <Icon aria-hidden className="h-[18px] w-[18px] print:hidden" />
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {info.photo && (
        <div className="portrait order-1 mx-auto w-56 sm:w-64 md:order-2 md:mx-0 md:w-full print:w-[38mm]">
          <Portraits urls={portraitUrls(cv)} name={name} />
        </div>
      )}
      {/* Scroll cue, fixed to the bottom of the first screen. */}
      <a
        href="#experience"
        aria-label="Scroll to experience"
        className="scroll-cue no-print absolute bottom-5 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 px-2 py-1 text-xs text-muted transition-colors hover:text-signal md:flex"
      >
        Scroll
        <ChevronDown aria-hidden className="h-4 w-4" />
      </a>
    </header>
  );
}
