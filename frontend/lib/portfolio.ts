// Shapes cv.yaml for the home page. Everything shown is derived from it; nothing is added here.
import { type CV, awardStats, formatMonth } from '@/lib/cv';

/** Short facts for the About list, each built from a field of cv.yaml. */
export function aboutFacts(cv: CV): string[] {
  const facts: string[] = [];
  for (const company of cv.experience ?? []) {
    const role = company.roles.find((r) => r.current);
    if (!role) continue;
    const lead = role.highlights?.[0];
    facts.push(
      `${role.title} at ${company.company} since ${formatMonth(role.start_date)}.${lead ? ` ${lead}.` : ''}`,
    );
  }
  if (cv.awards?.length) {
    const s = awardStats(cv.awards);
    facts.push(`${s.podiums} podium finishes and ${s.wins} wins in CTF and network security competitions in Indonesia, from ${s.first} to ${s.last}.`);
  }
  if (cv.certifications?.length) {
    facts.push(`Certified: ${cv.certifications.map((c) => `${c.name} (${c.date})`).join(' and ')}.`);
  }
  const srl = cv.experience?.find((c) => c.company === 'Security Research Labs')?.roles[0];
  const checks = srl?.highlights?.find((h) => h.toLowerCase().includes('vulnerability checks'));
  if (checks) facts.push(`${checks}.`);
  const firmware = srl?.highlights?.find((h) => h.toLowerCase().includes('firmware'));
  if (firmware) facts.push(`${firmware}.`);
  const uni = cv.education?.[0];
  if (uni) facts.push(`${uni.degree} in ${uni.field} from ${uni.school}, ${uni.end_date}.`);
  return facts;
}
