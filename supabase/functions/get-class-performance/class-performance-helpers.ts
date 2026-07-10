// Pure helpers for get-class-performance. Extracted so the schema-correct
// score derivation and class statistics are unit-testable without the
// network/serve() shell (mirrors generate-student-report/report-helpers.ts).

// The `grades` table has NO `score` column (the mark lives in `marks_obtained`
// DECIMAL). The 0-100 figure that matches the pass threshold (>= 50) and the
// avg/highest/lowest stats is `percentage`. PostgREST returns DECIMAL as a
// string, so coerce to Number and drop null/non-numeric.
// The table DOES have a nullable `deleted_at` column (soft-delete); the caller
// filters it at the query level, and computeClassStats also drops any row with a
// non-null `deleted_at` as defense-in-depth so soft-deleted grades never affect
// the stats.
export interface GradeRow {
  percentage?: number | string | null;
  student_id?: string | null;
  assessment_id?: string | null;
  deleted_at?: string | null;
}

export function toScore(grade: GradeRow): number | null {
  if (grade.percentage == null) return null;
  const n = Number(grade.percentage);
  return Number.isFinite(n) ? n : null;
}

export interface ClassStats {
  totalStudents: number;
  avgScore: string;
  passRate: string;
  highestScore: number;
  lowestScore: number;
}

// Compute the class-performance summary from the raw grade rows. `scores` are the
// numeric percentages; pass = score >= 50. With no scores, avg/passRate are 0 and
// highest/lowest fall back to 0/100 (preserving the prior contract).
export function computeClassStats(
  grades: GradeRow[],
  totalStudents: number,
): ClassStats {
  const scores = grades
    .filter((g) => g.deleted_at == null)
    .map((g) => toScore(g))
    .filter((s): s is number => s != null);

  const avgScore = scores.length > 0
    ? scores.reduce((sum, s) => sum + s, 0) / scores.length
    : 0;
  const passRate = scores.length > 0
    ? (scores.filter((s) => s >= 50).length / scores.length) * 100
    : 0;

  return {
    totalStudents,
    avgScore: avgScore.toFixed(1),
    passRate: passRate.toFixed(1),
    highestScore: scores.length > 0 ? Math.max(...scores) : 0,
    lowestScore: scores.length > 0 ? Math.min(...scores) : 100,
  };
}
