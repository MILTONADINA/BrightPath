import type { AlumniEmploymentReport } from '@/lib/api/alumni-outcomes';

/** Text label for the nonresponse bar (UX copy: "...did not respond..."). */
export function nonresponseSentence(report: AlumniEmploymentReport): string | null {
  const d = report.denominator;
  const cell = report.categories.find((c) => c.key === 'NONRESPONSE');
  if (d === null || d <= 0 || !cell || cell.suppressed || cell.count === null) return null;
  const pct = Math.round((cell.count / d) * 100);
  return `${cell.count} of ${d} did not respond (${pct}%). They stay in the denominator. Results may not represent them.`;
}
