import type { Metadata } from 'next';
import { getCV, photoUrl } from '@/lib/cv';
import Hero from '@/components/cv/hero';
import Experience from '@/components/cv/experience';
import Engagements from '@/components/cv/engagements';
import Awards from '@/components/cv/awards';
import Effects from '@/components/cv/effects';
import SectionNav, { type NavTab } from '@/components/cv/section-nav';
import { CertsAndSkills, EducationAndLanguages, Projects } from '@/components/cv/details';

// Rendered on the server per request; the cv-service fetch itself is cached for 60s.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const cv = await getCV();
  if (!cv) return { title: 'CV' };
  const name = `${cv.basic_info.first_name} ${cv.basic_info.last_name}`;
  const description = cv.summary.split(/(?<=\.)\s/)[0];
  return {
    title: { absolute: `${name}, ${cv.basic_info.headline}` },
    description,
    openGraph: { title: name, description, type: 'profile', images: [photoUrl(cv)] },
  };
}

export default async function CVPage() {
  const cv = await getCV();

  if (!cv) {
    return (
      <div className="mx-auto max-w-page px-5 py-24 sm:px-8">
        <h1 className="display text-2xl">The CV couldn&apos;t be loaded</h1>
        <p className="mt-3 max-w-measure text-muted">
          The CV service didn&apos;t respond. Reload the page in a minute.
        </p>
      </div>
    );
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: `${cv.basic_info.first_name} ${cv.basic_info.last_name}`,
    jobTitle: cv.basic_info.headline,
    address: cv.basic_info.location,
    sameAs: (cv.links ?? []).map((l) => l.url),
  };

  return (
    <article className="mx-auto max-w-page px-5 pb-8 sm:px-8 print:max-w-none print:px-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <Effects />
      <Hero cv={cv} />
      <SectionNav tabs={tabsFor(cv)} />
      {cv.experience && <Experience companies={cv.experience} />}
      {cv.engagements && <Engagements engagements={cv.engagements} />}
      {cv.awards && <Awards awards={cv.awards} />}
      <CertsAndSkills certs={cv.certifications ?? []} groups={cv.skills ?? []} />
      {cv.projects && <Projects projects={cv.projects} />}
      {cv.education && <EducationAndLanguages education={cv.education} languages={cv.languages ?? []} />}
    </article>
  );
}

/** Tabs for the sections this CV actually has, in page order. */
function tabsFor(cv: NonNullable<Awaited<ReturnType<typeof getCV>>>): NavTab[] {
  const tabs: [boolean, NavTab][] = [
    [!!cv.experience?.length, { id: 'experience', label: 'Experience' }],
    [!!cv.engagements?.length, { id: 'engagements', label: 'Engagements' }],
    [!!cv.awards?.length, { id: 'awards', label: 'Competitions' }],
    [!!(cv.certifications?.length || cv.skills?.length), { id: cv.certifications?.length ? 'certifications' : 'skills', label: 'Skills' }],
    [!!cv.projects?.length, { id: 'projects', label: 'Projects' }],
    [!!cv.education?.length, { id: 'education', label: 'Education' }],
  ];
  return tabs.filter(([shown]) => shown).map(([, tab]) => tab);
}
