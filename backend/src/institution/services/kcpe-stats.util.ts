// Pure subject-ranking aggregation extracted verbatim from
// PrimaryService.computeSubjectExtremes to honour the god-files limit.
// No behaviour change.

type ProgressSubjectRow = {
  score: unknown;
  kcpe_prep_modules: { subject: string | null } | null;
};

/**
 * Group KCPE progress by module subject and rank by average score.
 * Returns null for both when there is no scored progress to rank.
 */
export function computeSubjectExtremes(rows: ProgressSubjectRow[]): {
  topSubject: string | null;
  weakestSubject: string | null;
} {
  const totals = new Map<string, { sum: number; count: number }>();
  for (const r of rows) {
    const subject = r.kcpe_prep_modules?.subject;
    if (!subject) continue;
    const entry = totals.get(subject) ?? { sum: 0, count: 0 };
    entry.sum += Number(r.score) || 0;
    entry.count += 1;
    totals.set(subject, entry);
  }

  if (totals.size === 0) {
    return { topSubject: null, weakestSubject: null };
  }

  let topSubject: string | null = null;
  let weakestSubject: string | null = null;
  let topAvg = -Infinity;
  let weakestAvg = Infinity;
  for (const [subject, { sum, count }] of totals) {
    const avg = sum / count;
    if (avg > topAvg) {
      topAvg = avg;
      topSubject = subject;
    }
    if (avg < weakestAvg) {
      weakestAvg = avg;
      weakestSubject = subject;
    }
  }
  return { topSubject, weakestSubject };
}
