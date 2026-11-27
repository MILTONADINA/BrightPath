import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** Maximum used when a create omits total marks (unchanged legacy default). */
export const DEFAULT_MAX_MARKS = 100;

/**
 * FR-006 expand: one maximum writes BOTH the legacy integer column (max_marks)
 * and the exact decimal column (max_marks_exact). Reads use max_marks_exact.
 * The integer column can only hold whole numbers, so a non-integer or
 * non-positive maximum is refused before any write.
 */
export function maxMarksColumns(value: number): {
  max_marks: number;
  max_marks_exact: Prisma.Decimal;
} {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new BadRequestException('max_marks must be a positive whole number');
  }
  return { max_marks: value, max_marks_exact: new Prisma.Decimal(value) };
}

/** Update patch: writes both columns only when the caller sent a maximum. */
export function maxMarksPatch(value: number | null | undefined): {
  max_marks?: number;
  max_marks_exact?: Prisma.Decimal;
} {
  return value === undefined || value === null ? {} : maxMarksColumns(value);
}
