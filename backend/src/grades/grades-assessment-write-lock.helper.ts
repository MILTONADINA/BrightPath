import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';
import {
  exactOf,
  maxMarksExactAtResponseEdge,
} from './grades-max-exact.helper';

export interface AssessmentGradeWrite {
  assessmentId: string;
  marksObtained?: number;
  expectedMaxMarks?: number | null;
}

/** The locked maximum of one assessment: exact authority plus the legacy integer mirror. */
export interface LockedAssessmentMax {
  /** FR-006: authoritative exact maximum (assessments.max_marks_exact). */
  exact: Prisma.Decimal;
  /** Legacy integer column, still dual-written to grades.max_marks for legacy readers. */
  legacy: number;
}

/**
 * Lock assessment parents and validate marks against the locked EXACT maximum (FR-006).
 *
 * Assessment cap edits take the same FOR UPDATE lock. Repeating the range and
 * divisor decision after this lock is what makes the cross-table invariant
 * correct on the applied schema; callers must not rely on a pending trigger or
 * on a maximum read before their transaction began. Comparisons use
 * Prisma.Decimal; the integer column is never the authority.
 */
export async function lockAssessmentsForGradeWrites(
  tx: Prisma.TransactionClient,
  tenantId: string,
  writes: Array<string | AssessmentGradeWrite>,
): Promise<Map<string, LockedAssessmentMax>> {
  const normalized = writes.map((write) =>
    typeof write === 'string' ? { assessmentId: write } : write,
  );
  const ids = [...new Set(normalized.map((write) => write.assessmentId))];
  if (ids.length === 0) return new Map();
  const rows = await requireAssessmentSoftDeleteSchema(() =>
    tx.$queryRaw<
      Array<{
        id: string;
        status: string | null;
        max_marks: number;
        max_marks_exact: Prisma.Decimal | string;
      }>
    >(Prisma.sql`
      SELECT id, status, max_marks, max_marks_exact
      FROM assessments
      WHERE tenant_id = ${tenantId}::uuid
        AND id IN (${Prisma.join(ids)})
        AND deleted_at IS NULL
      FOR UPDATE
    `),
  );
  const released = rows.find((row) => row.status === 'released');
  if (released) {
    throw new DomainException(
      ErrorCode.GRADE_LOCKED,
      'Grades for a released assessment cannot be modified',
      { assessmentId: released.id },
    );
  }
  const maxByAssessment = new Map<string, LockedAssessmentMax>(
    rows.map((row) => [
      row.id,
      { exact: exactOf(row.max_marks_exact), legacy: Number(row.max_marks) },
    ]),
  );
  for (const write of normalized) {
    const locked = maxByAssessment.get(write.assessmentId);
    // A parent absent from the locked live set was deleted (tombstoned) or
    // never existed in this tenant; a stale preflight must not write grades.
    if (locked === undefined) {
      throw new NotFoundException('Assessment not found');
    }
    if (
      write.expectedMaxMarks != null &&
      !exactOf(write.expectedMaxMarks).equals(locked.exact)
    ) {
      throw new ConflictException(
        'Assessment maximum changed concurrently; retry the grade write',
      );
    }
    if (
      write.marksObtained != null &&
      exactOf(write.marksObtained).gt(locked.exact)
    ) {
      // The decision is exact; the legacy integer stays in the message and
      // details for existing clients, and the exact string is additive.
      throw new DomainException(
        ErrorCode.GRADE_OUT_OF_RANGE,
        `Marks obtained (${write.marksObtained}) cannot exceed assessment max marks (${locked.legacy})`,
        {
          marksObtained: write.marksObtained,
          maxMarks: locked.legacy,
          maxMarksExact: maxMarksExactAtResponseEdge(locked.exact),
        },
      );
    }
  }
  return maxByAssessment;
}

/**
 * Legacy-shaped wrapper: the same lock and exact decisions, returning the integer mirror that
 * callers still dual-write into grades.max_marks. Use lockAssessmentsForGradeWrites for the
 * exact maximum.
 */
export async function assertAssessmentsAcceptGradeWrites(
  tx: Prisma.TransactionClient,
  tenantId: string,
  writes: Array<string | AssessmentGradeWrite>,
): Promise<Map<string, number>> {
  const locked = await lockAssessmentsForGradeWrites(tx, tenantId, writes);
  return new Map([...locked].map(([id, max]) => [id, max.legacy]));
}
