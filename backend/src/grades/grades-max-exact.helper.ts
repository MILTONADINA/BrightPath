import { Prisma } from '@prisma/client';

/**
 * BPA-ACADEMIC-STRUCTURE FR-006 (INV-TRUTH-026): exact assessment maxima.
 *
 * The exact maximum (assessments.max_marks_exact, grades.max_marks_exact, numeric(12,4)) is the
 * authority; the legacy integer column is still dual-written for legacy readers only. Arithmetic
 * on these values uses Prisma.Decimal, never JavaScript number arithmetic.
 *
 * NAMED ROUNDING BOUNDARY: an exact maximum leaves the API as a decimal STRING with
 * MAX_MARKS_EXACT_RESPONSE_SCALE fraction digits. The stored scale is the same (numeric(12,4)),
 * so the boundary is lossless today; the rounding mode is still named so a future scale change
 * cannot round silently.
 */
export const MAX_MARKS_EXACT_RESPONSE_SCALE = 4;
export const MAX_MARKS_EXACT_RESPONSE_ROUNDING = Prisma.Decimal.ROUND_HALF_UP;

/** Response edge: exact maximum to a decimal string; null stays null (no maximum, never zero). */
export function maxMarksExactAtResponseEdge(
  value: Prisma.Decimal | string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;
  return new Prisma.Decimal(value).toFixed(
    MAX_MARKS_EXACT_RESPONSE_SCALE,
    MAX_MARKS_EXACT_RESPONSE_ROUNDING,
  );
}

/** A client number (legacy DTO field) as an exact decimal, through its string form. */
export function exactOf(value: number | string | Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(
    typeof value === 'number' ? String(value) : value,
  );
}

/**
 * Percentage of the exact maximum, as Decimal. Only the legacy letter-scale lookup converts the
 * result to a number (calculateLetterGrade takes a number); no maximum arithmetic is done in JS.
 */
export function exactPercentage(
  marks: number | string | Prisma.Decimal,
  max: Prisma.Decimal | null,
): Prisma.Decimal {
  if (!max || max.lte(0)) return new Prisma.Decimal(0);
  return exactOf(marks).div(max).mul(100);
}
