import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertAssessmentsAcceptGradeWrites } from './grades-assessment-write-lock.helper';

type GradeKey = {
  student_id: string;
  subject_id: string;
  assessment_id: string;
  term_id: string;
};

/**
 * Reject a bulk grade write if ANY target slot holds a LIVE verified grade.
 * Prisma upsert can't guard verified_at inline, so the bulk paths call this as
 * the FIRST statement INSIDE a Serializable transaction — a concurrent publish
 * that commits between this check and the upserts then triggers a serialization
 * abort (the caller retries and sees GRADE_LOCKED) instead of silently
 * overwriting a published academic record.
 */
export async function assertNoVerifiedGradeInBatch(
  tx: Prisma.TransactionClient,
  keys: GradeKey[],
  tenantId: string,
): Promise<void> {
  if (keys.length === 0) return;
  await assertAssessmentsAcceptGradeWrites(
    tx,
    tenantId,
    keys.map((key) => key.assessment_id),
  );
  const locked = await tx.grades.findFirst({
    where: {
      deleted_at: null,
      verified_at: { not: null },
      OR: keys.map((k) => ({
        student_id: k.student_id,
        subject_id: k.subject_id,
        assessment_id: k.assessment_id,
        term_id: k.term_id,
      })),
    },
    select: { id: true },
  });
  if (locked) {
    throw new DomainException(
      ErrorCode.GRADE_LOCKED,
      'A verified grade in the batch cannot be modified — unverify it first',
      { gradeId: locked.id },
    );
  }
}
