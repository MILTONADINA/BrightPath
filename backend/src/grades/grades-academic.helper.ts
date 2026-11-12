import { Prisma } from '@prisma/client';
import { pointsForLetter, type GradeRange } from './grades-scale.helper';

/**
 * Shared pure helpers for the tertiary academic surfaces (course enrollments,
 * GPA, academic standing). Extracted so the controllers/services stay within
 * their line limits and the letter->points map matches the portal exactly
 * (apps/portal/src/lib/api/grades/core.ts `gradeToPoints`).
 */

type DecimalInput = Prisma.Decimal | number | string | null | undefined;

const decimal = (value: DecimalInput): Prisma.Decimal =>
  new Prisma.Decimal(value == null ? 0 : String(value));

/** Round to 2 decimal places using explicit half-up product rounding. */
export const round2 = (n: number): number =>
  decimal(n).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toNumber();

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

interface CourseGpaRow {
  grade: string | null;
  credits_earned: DecimalInput;
  semester_id: string | null;
  courses: { credit_hours: number } | null;
}

interface GpaSummary {
  cumulativeGpa: number;
  totalCredits: number;
  totalGradePoints: number;
  termGpa: number;
}

/**
 * Accumulate GPA in Decimal. With 1.1 credits at A and 0.1 at A-, Number
 * accumulation produces 3.974999… and displays 3.97 instead of half-up 3.98.
 */
export function calculateGpaSummary(
  rows: CourseGpaRow[],
  termId?: string,
  scale?: GradeRange[] | null,
): GpaSummary {
  let totalCredits = decimal(0);
  let totalPoints = decimal(0);
  let termCredits = decimal(0);
  let termPoints = decimal(0);
  for (const row of rows) {
    const points = letterToPoints(row.grade, scale);
    if (points == null) continue;
    const credits = decimal(
      row.credits_earned ?? row.courses?.credit_hours ?? 0,
    );
    if (!credits.gt(0)) continue;
    const gradePoints = decimal(points).mul(credits);
    totalCredits = totalCredits.add(credits);
    totalPoints = totalPoints.add(gradePoints);
    if (termId && row.semester_id === termId) {
      termCredits = termCredits.add(credits);
      termPoints = termPoints.add(gradePoints);
    }
  }
  const rounded = (value: Prisma.Decimal): number =>
    value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toNumber();
  return {
    cumulativeGpa: totalCredits.gt(0)
      ? rounded(totalPoints.div(totalCredits))
      : 0,
    totalCredits: totalCredits.toNumber(),
    totalGradePoints: rounded(totalPoints),
    termGpa: termCredits.gt(0) ? rounded(termPoints.div(termCredits)) : 0,
  };
}

/**
 * Shape consumed by apps/portal grades/academic.ts `AcademicPerformance`.
 * FR-001: carries no rank/position — ranking has no accepted operation.
 */
export interface AcademicPerformanceResult {
  average: number;
  averageGrade: string;
  totalSubjects: number;
  passedSubjects: number;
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
  scale?: GradeRange[] | null,
): number | null {
  if (!grade) return null;
  // A tenant-configured scale is authoritative. Schools on a 5.0 or 9-point
  // scale persist their own points, and using the US 4.0 map instead produced
  // a wrong GPA — and, through standingFromGpa, a wrong academic standing.
  const configured = pointsForLetter(scale, grade);
  if (configured != null) return configured;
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
  'president_list' | 'dean_list' | 'good' | 'probation' | 'suspension';

/** Derive an academic-standing code from a cumulative GPA (0.0–4.0 scale). */
export function standingFromGpa(
  gpa: number,
  scaleMax?: number | null,
): AcademicStanding {
  // The bands are fractions of the scale, not absolute points. On a 5.0 scale a
  // 3.9 GPA is 78% — solid, not president's list — while the old absolute
  // thresholds would have awarded the top honour, and on a 9-point scale every
  // student above 2.0 read as "good" regardless of performance.
  const max = scaleMax && scaleMax > 0 ? scaleMax : 4.0;
  const ratio = gpa / max;
  if (ratio >= 3.85 / 4) return 'president_list';
  if (ratio >= 3.5 / 4) return 'dean_list';
  if (ratio >= 2.0 / 4) return 'good';
  if (ratio >= 1.0 / 4) return 'probation';
  return 'suspension';
}
