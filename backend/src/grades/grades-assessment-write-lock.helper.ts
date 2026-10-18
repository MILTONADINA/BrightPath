import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';

export interface AssessmentGradeWrite {
  assessmentId: string;
  marksObtained?: number;
  expectedMaxMarks?: number | null;
}

/**
 * Lock assessment parents and validate marks against the locked maximum.
 *
 * Assessment cap edits take the same FOR UPDATE lock. Repeating the range and
 * divisor decision after this lock is what makes the cross-table invariant
 * correct on the applied schema; callers must not rely on a pending trigger or
 * on a maximum read before their transaction began.
 */
export async function assertAssessmentsAcceptGradeWrites(
  tx: Prisma.TransactionClient,
  tenantId: string,
  writes: Array<string | AssessmentGradeWrite>,
): Promise<Map<string, number>> {
  const normalized = writes.map((write) =>
    typeof write === 'string' ? { assessmentId: write } : write,
  );
  const ids = [...new Set(normalized.map((write) => write.assessmentId))];
  if (ids.length === 0) return new Map();
  const rows = await requireAssessmentSoftDeleteSchema(() =>
    tx.$queryRaw<
      Array<{ id: string; status: string | null; max_marks: number }>
    >(Prisma.sql`
      SELECT id, status, max_marks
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
  const maxByAssessment = new Map(
    rows.map((row) => [row.id, Number(row.max_marks)]),
  );
  for (const write of normalized) {
    const maxMarks = maxByAssessment.get(write.assessmentId);
    // A parent absent from the locked live set was deleted (tombstoned) or
    // never existed in this tenant; a stale preflight must not write grades.
    if (maxMarks === undefined) {
      throw new NotFoundException('Assessment not found');
    }
    if (
      write.expectedMaxMarks != null &&
      Number(write.expectedMaxMarks) !== maxMarks
    ) {
      throw new ConflictException(
        'Assessment maximum changed concurrently; retry the grade write',
      );
    }
    if (write.marksObtained != null && write.marksObtained > maxMarks) {
      throw new DomainException(
        ErrorCode.GRADE_OUT_OF_RANGE,
        `Marks obtained (${write.marksObtained}) cannot exceed assessment max marks (${maxMarks})`,
        { marksObtained: write.marksObtained, maxMarks },
      );
    }
  }
  return maxByAssessment;
}
