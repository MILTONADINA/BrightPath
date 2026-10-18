// Pure helpers for get-class-performance. Extracted so the schema-correct
// score derivation and class statistics are unit-testable without the
// network/serve() shell (mirrors generate-student-report/report-helpers.ts).

// The `grades` table has NO `score` column (the mark lives in `marks_obtained`
// DECIMAL). The 0-100 figure used for avg/highest/lowest is `percentage`.
// Pass/fail, however, is the backend rule: marks_obtained >= 50% of the
// assessment's max_marks. PostgREST returns DECIMAL as a string, so coerce to
// Number and drop null/non-numeric.
// The table DOES have a nullable `deleted_at` column (soft-delete); the caller
// filters it at the query level, and computeClassStats also drops any row with a
// non-null `deleted_at` as defense-in-depth so soft-deleted grades never affect
// the stats.
export interface GradeRow {
  percentage?: number | string | null;
  marks_obtained?: number | string | null;
  max_marks?: number | string | null;
  student_id?: string | null;
  assessment_id?: string | null;
  deleted_at?: string | null;
}

export function toScore(grade: GradeRow): number | null {
  if (grade.percentage == null) return null;
  const n = Number(grade.percentage);
  return Number.isFinite(n) ? n : null;
}

function finiteNumber(
  value: number | string | null | undefined,
): number | null {
  if (value == null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Mirror the canonical backend assessment rule against authoritative mark
 * fields, never a locally chosen percentage threshold. The assessment row is
 * preferred; grades.max_marks is the applied-schema fallback for an otherwise
 * valid grade whose optional enrichment row is unavailable.
 */
export function didGradePass(
  grade: GradeRow,
  assessmentMaxMarks: ReadonlyMap<string, number>,
): boolean | null {
  const marks = finiteNumber(grade.marks_obtained);
  const assessmentMaximum = grade.assessment_id
    ? assessmentMaxMarks.get(grade.assessment_id)
    : undefined;
  const maximum = finiteNumber(assessmentMaximum ?? grade.max_marks);
  if (marks == null || maximum == null || maximum <= 0) return null;
  return marks >= maximum * 0.5;
}

export interface ClassStats {
  totalStudents: number;
  avgScore: string;
  passRate: string;
  highestScore: number | null;
  lowestScore: number | null;
}

// Compute the class-performance summary from raw grade rows. Display statistics
// remain percentages, while pass/fail uses the same mark/max-mark predicate as
// the backend. With no scores, avg/passRate are 0 while the range is null: an
// empty class has no truthful high or low score.
export function computeClassStats(
  grades: GradeRow[],
  totalStudents: number,
  assessmentMaxMarks: ReadonlyMap<string, number> = new Map(),
): ClassStats {
  const liveGrades = grades
    .filter((g) => g.deleted_at == null)
    .map((grade) => ({ grade, score: toScore(grade) }))
    .filter((row): row is { grade: GradeRow; score: number } =>
      row.score != null
    );
  const scores = liveGrades.map(({ score }) => score);
  const passJudgments = liveGrades
    .map(({ grade }) => didGradePass(grade, assessmentMaxMarks))
    .filter((passed): passed is boolean => passed != null);

  const avgScore = scores.length > 0
    ? scores.reduce((sum, s) => sum + s, 0) / scores.length
    : 0;
  const passRate = passJudgments.length > 0
    ? (passJudgments.filter(Boolean).length / passJudgments.length) * 100
    : 0;

  return {
    totalStudents,
    avgScore: avgScore.toFixed(1),
    passRate: passRate.toFixed(1),
    highestScore: scores.length > 0 ? Math.max(...scores) : null,
    lowestScore: scores.length > 0 ? Math.min(...scores) : null,
  };
}
