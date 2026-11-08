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
 * Reject a bulk grade write if ANY target slot holds a LIVE verified grade, or a
 * WITHDRAWN grade (BP-GRADE-WITHDRAW-001). A withdrawn row is soft-deleted, so
 * the live-only check would miss it; the bulk upsert would then resurrect it
 * with deleted_at: null and the grades_withdrawal_lock_guard trigger would
 * surface as a raw 500. Refuse it explicitly with GRADE_LOCKED instead.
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
      AND: [
        { tenant_id: tenantId },
        {
          OR: keys.map((k) => ({
            student_id: k.student_id,
            subject_id: k.subject_id,
            assessment_id: k.assessment_id,
            term_id: k.term_id,
          })),
        },
        {
          OR: [
            { deleted_at: null, verified_at: { not: null } },
            { withdrawn_at: { not: null } },
          ],
        },
      ],
    },
    select: { id: true, withdrawn_at: true },
  });
  if (locked?.withdrawn_at) {
    throw new DomainException(
      ErrorCode.GRADE_LOCKED,
      'A withdrawn grade in the batch cannot be written — it returns only through an approved grade revision',
      { gradeId: locked.id },
    );
  }
  if (locked) {
    throw new DomainException(
      ErrorCode.GRADE_LOCKED,
      'A verified grade in the batch cannot be modified — unverify it first',
      { gradeId: locked.id },
    );
  }
}
