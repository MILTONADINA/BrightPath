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
  /** null when no school pass mark is configured (INV-TRUTH-021). */
  passedSubjects: number | null;
  passMarkConfigured?: boolean;
  classAverage?: number;
}

/**
 * Map a letter grade to GPA quality points using ONLY the tenant's configured
 * scale (FR-002: no built-in letter table). Returns `null` when the scale does
 * not define the letter, so the caller EXCLUDES it from a GPA average rather
 * than counting it as 0.0, and when no scale is configured at all.
 */
export function letterToPoints(
  grade: string | null | undefined,
  scale?: GradeRange[] | null,
): number | null {
  if (!grade) return null;
  return pointsForLetter(scale, grade);
}
