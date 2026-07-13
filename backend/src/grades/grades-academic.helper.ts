/**
 * Shared pure helpers for the tertiary academic surfaces (course enrollments,
 * GPA, academic standing). Extracted so the controllers/services stay within
 * their line limits and the letter->points map matches the portal exactly
 * (apps/portal/src/lib/api/grades/core.ts `gradeToPoints`).
 */

/** Round to 2 decimal places. */
export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Percentage of a grade row, falling back to marks/max when null. */
export const gradePct = (g: {
  percentage: unknown;
  marks_obtained: unknown;
  max_marks: number;
}): number =>
  g.percentage != null
    ? Number(g.percentage)
    : g.max_marks > 0
      ? (Number(g.marks_obtained) / g.max_marks) * 100
      : 0;

/** Shape consumed by apps/portal grades/academic.ts `GPARecord`. */
export interface GpaRecordRow {
  id: string;
  gpa_type: 'cumulative';
  gpa: number;
  credits: number;
  credits_earned: number;
  academic_standing: string;
}

/** Shape consumed by apps/portal grades/academic.ts `StudentGPA`. */
export interface StudentGpaResult {
  student_id: string;
  cumulative_gpa: number;
  term_gpa?: number;
  total_credits: number;
  total_grade_points: number;
}

/** Shape consumed by apps/portal grades/academic.ts `AcademicPerformance`. */
export interface AcademicPerformanceResult {
  average: number;
  averageGrade: string;
  totalSubjects: number;
  passedSubjects: number;
  rank?: number;
  classAverage?: number;
}

/**
 * Map a letter grade to GPA quality points on the standard 4.0 scale.
 * Mirrors the portal's `gradeToPoints`. Returns `null` for a grade that is not
 * gradeable (e.g. withdrawn/incomplete/unknown) so the caller can EXCLUDE it
 * from a GPA average rather than counting it as a 0.0.
 */
export function letterToPoints(
  grade: string | null | undefined,
): number | null {
  if (!grade) return null;
  const map: Record<string, number> = {
    'A+': 4.0,
    A: 4.0,
    'A-': 3.7,
    'B+': 3.3,
    B: 3.0,
    'B-': 2.7,
    'C+': 2.3,
    C: 2.0,
    'C-': 1.7,
    'D+': 1.3,
    D: 1.0,
    'D-': 0.7,
    F: 0.0,
    E: 0.0,
  };
  return map[grade.toUpperCase()] ?? null;
}

/** Academic-standing codes the portal renders (useCourseCredits.getStandingLabel). */
export type AcademicStanding =
  | 'president_list'
  | 'dean_list'
  | 'good'
  | 'probation'
  | 'suspension';

/** Derive an academic-standing code from a cumulative GPA (0.0–4.0 scale). */
export function standingFromGpa(gpa: number): AcademicStanding {
  if (gpa >= 3.85) return 'president_list';
  if (gpa >= 3.5) return 'dean_list';
  if (gpa >= 2.0) return 'good';
  if (gpa >= 1.0) return 'probation';
  return 'suspension';
}
