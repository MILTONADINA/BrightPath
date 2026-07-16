// Pure subject-ranking helper for PrimaryService.getStats.
// Input rows are per-subject AVG(score) figures computed DB-side over the FULL
// scored-progress set (GROUP BY subject, no row cap) — this helper only picks
// the highest/weakest average. Keeping it pure keeps the service under the
// god-files limit and the ranking independently testable.

type SubjectAverageRow = {
  subject: string | null;
  // AVG(score) from a $queryRaw comes back as Decimal | string | number | null.
  avg_score: unknown;
};

/**
 * Pick the top (highest average) and weakest (lowest average) subject from the
 * per-subject averages. Ties resolve to the first row encountered (strict
 * > / <). Returns null for both when there are no ranked subjects.
 */
export function computeSubjectExtremes(rows: SubjectAverageRow[]): {
  topSubject: string | null;
  weakestSubject: string | null;
} {
  let topSubject: string | null = null;
  let weakestSubject: string | null = null;
  let topAvg = -Infinity;
  let weakestAvg = Infinity;
  for (const r of rows) {
    if (!r.subject) continue;
    const avg = Number(r.avg_score) || 0;
    if (avg > topAvg) {
      topAvg = avg;
      topSubject = r.subject;
    }
    if (avg < weakestAvg) {
      weakestAvg = avg;
      weakestSubject = r.subject;
    }
  }
  return { topSubject, weakestSubject };
}
