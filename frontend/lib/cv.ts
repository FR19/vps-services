// Types and fetch helper for the cv-service API (see services/cv-go/internal/models/cv.go).

export interface Link {
  label: string;
  url: string;
  icon: string;
}

export interface Role {
  title: string;
  start_date: string;
  end_date?: string;
  current: boolean;
  highlights: string[] | null;
}

export interface Company {
  company: string;
  location?: string;
  roles: Role[];
}

export interface Engagement {
  sector: string;
  type: string;
  scope: string[] | null;
  summary: string;
  via?: string;
}

export type Rank = '1' | '2' | '3' | 'finalist' | 'honorable';

export interface Award {
  title: string;
  rank: Rank;
  writeup?: string;
}

export interface AwardYear {
  year: number;
  items: Award[];
}

export interface Certification {
  name: string;
  short?: string;
  issuer: string;
  date: string;
  credential?: string;
  url?: string;
}

export interface SkillGroup {
  group: string;
  items: string[];
}

export interface Project {
  name: string;
  description: string;
  technologies: string[] | null;
  link?: string;
  repo?: string;
}

export interface Education {
  school: string;
  degree: string;
  field: string;
  start_date?: string;
  end_date?: string;
}

export interface Language {
  name: string;
  level: string;
}

export interface CV {
  basic_info: {
    first_name: string;
    last_name: string;
    headline: string;
    roles: string[] | null;
    location: string;
    photo?: string;
    /** Short hash of the photo file; changes whenever the photo does. */
    photo_version?: string;
    /** Every portrait on disk, main photo first. Portrait i is /api/cv/photo?i=<i>. */
    portraits?: { version: string }[];
  };
  summary: string;
  links: Link[] | null;
  experience: Company[] | null;
  engagements: Engagement[] | null;
  awards: AwardYear[] | null;
  certifications: Certification[] | null;
  skills: SkillGroup[] | null;
  projects: Project[] | null;
  education: Education[] | null;
  languages: Language[] | null;
}

export function photoUrl(cv: CV): string {
  const v = cv.basic_info.photo_version;
  return v ? `/api/cv/photo?v=${v}` : '/api/cv/photo';
}

/** URLs of all portraits, main photo first. Versioned, so each can be cached forever. */
export function portraitUrls(cv: CV): string[] {
  const list = cv.basic_info.portraits ?? [];
  if (list.length === 0) return [photoUrl(cv)];
  return list.map((p, i) => (i === 0 ? `/api/cv/photo?v=${p.version}` : `/api/cv/photo?i=${i}&v=${p.version}`));
}

/** Internal URL of cv-service. Server-side only: never exposed to the browser. */
export const CV_API_URL = process.env.CV_API_URL ?? 'http://localhost:8080';

export async function getCV(): Promise<CV | null> {
  try {
    const res = await fetch(`${CV_API_URL}/cv`, { next: { revalidate: 60 } });
    if (!res.ok) {
      console.error(`cv-service responded ${res.status}`);
      return null;
    }
    return (await res.json()) as CV;
  } catch (err) {
    console.error('cv-service unreachable', err);
    return null;
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2022-01" → "Jan 2022", "2021" → "2021". */
export function formatMonth(value?: string): string {
  if (!value) return '';
  const [year, month] = value.split('-');
  const m = Number(month);
  return m >= 1 && m <= 12 ? `${MONTHS[m - 1]} ${year}` : year;
}

export function formatRange(start: string, end: string | undefined, current: boolean): string {
  return `${formatMonth(start)} – ${current ? 'present' : formatMonth(end)}`;
}

export function yearOf(value?: string): number | undefined {
  const y = Number(value?.slice(0, 4));
  return Number.isFinite(y) && y > 0 ? y : undefined;
}

/** Split "Main part — detail" (or "A · B") into its two halves. */
export function splitTitle(value: string): [string, string | undefined] {
  const match = value.match(/^(.*?)\s+[—·]\s+(.*)$/);
  return match ? [match[1], match[2]] : [value, undefined];
}

export function awardStats(awards: AwardYear[]) {
  const items = awards.flatMap((y) => y.items);
  const podiums = items.filter((a) => a.rank === '1' || a.rank === '2' || a.rank === '3');
  const years = awards.map((y) => y.year);
  return {
    podiums: podiums.length,
    wins: podiums.filter((a) => a.rank === '1').length,
    first: Math.min(...years),
    last: Math.max(...years),
  };
}
