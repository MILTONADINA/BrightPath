import { Prisma } from '@prisma/client';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';

type ExistingGradeEffect = {
  marks_obtained: unknown;
  max_marks: unknown;
  letter_grade?: string | null;
  points?: unknown;
  remarks?: string | null;
};

function decimalEquals(left: unknown, right: unknown): boolean {
  try {
    return new Prisma.Decimal(String(left)).equals(
      new Prisma.Decimal(String(right)),
    );
  } catch {
    return false;
  }
}

/** Exact material-effect proof required before acknowledging a no-base replay. */
export function gradeReplayEffectMatches(
  existing: ExistingGradeEffect,
  dto: SyncPushGradeDto,
  authoritativeMaxMarks: number,
): boolean {
  return (
    decimalEquals(existing.marks_obtained, dto.marks_obtained) &&
    decimalEquals(existing.max_marks, authoritativeMaxMarks) &&
    (existing.letter_grade ?? null) === (dto.letter_grade ?? null) &&
    (dto.points === undefined || decimalEquals(existing.points, dto.points)) &&
    (existing.remarks ?? null) === (dto.remarks ?? null)
  );
}
