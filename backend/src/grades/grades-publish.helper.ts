import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { logGradeMutation } from './grade-audit.helper';

const verifyData = (userId: string) => ({
  verified_by: userId,
  verified_at: new Date(),
  updated_at: new Date(),
});

/**
 * Separation of duties (BP-GRADE-PUBLISH-001, BP-GRADE-APPROVE-001): the person
 * who entered an unverified grade cannot publish it; entering a mark is not a
 * review. The message names no grade or learner (INV-SEC-005).
 */
const PREPARER_PUBLISH_REFUSED =
  'The preparer of an unverified grade cannot publish it';

/** Refuse a single publish when the actor is the unverified grade's preparer. */
export function assertNotPreparerOfUnverified(
  grade: { verified_at: Date | null; entered_by: string },
  userId: string,
): void {
  if (!grade.verified_at && grade.entered_by === userId) {
    throw new ForbiddenException(PREPARER_PUBLISH_REFUSED);
  }
}

/**
 * Publishing makes an unverified grade visible, so its assessment must already
 * have passed the configured review chain (verify-hod, then exam officer:
 * status verified or released). A missing, deleted or unreviewed assessment is
 * refused as a whole; nothing is published around the review (BP-GRADE-PUBLISH-001,
 * BP-GRADE-SUBMIT-001). The message names no grade, learner or assessment.
 */
const NOT_APPROVED_PUBLISH_REFUSED =
  'Grades can be published only after their assessment has been verified';

export async function assertAssessmentsApprovedForPublish(
  prisma: PrismaService,
  assessmentIds: string[],
  tenantId: string,
): Promise<void> {
  const ids = [...new Set(assessmentIds)];
  if (ids.length === 0) return;
  const rows = await prisma.assessments.findMany({
    where: { id: { in: ids }, tenant_id: tenantId, deleted_at: null },
    select: { id: true, status: true },
  });
  const approved = new Set(
    rows
      .filter((row) => row.status === 'verified' || row.status === 'released')
      .map((row) => row.id),
  );
  if (ids.some((id) => !approved.has(id))) {
    throw new UnprocessableEntityException(NOT_APPROVED_PUBLISH_REFUSED);
  }
}

/**
 * Refuse a bulk publish if any unverified grade in the batch was entered by the
 * actor, or sits in an assessment that has not passed review: the whole batch
 * is refused, nothing is silently skipped.
 */
export async function assertNoPreparerInBulkPublish(
  prisma: PrismaService,
  ids: string[],
  tenantId: string,
  userId: string,
): Promise<void> {
  const unverified = await prisma.grades.findMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      deleted_at: null,
      verified_at: null,
    },
    select: { id: true, entered_by: true, assessment_id: true },
  });
  if (unverified.some((row) => row.entered_by === userId)) {
    throw new ForbiddenException(PREPARER_PUBLISH_REFUSED);
  }
  await assertAssessmentsApprovedForPublish(
    prisma,
    unverified.map((row) => row.assessment_id),
    tenantId,
  );
}

/**
 * Compare-and-set publish of a single grade. A grade is verified ONCE: the
 * verified_at:null WHERE means a re-publish of an already-verified grade is an
 * idempotent no-op that leaves the original verifier/timestamp intact
 * (provenance is immutable, matching update()/remove()). Only the FIRST publish
 * audits. The entered_by:{not} predicate keeps the preparer out even under a
 * race with the pre-check. Existence + the returned row are the caller's
 * responsibility.
 */
export async function publishGradeCas(
  prisma: PrismaService,
  audit: AuditService,
  id: string,
  tenantId: string,
  userId: string,
): Promise<void> {
  const res = await prisma.grades.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      verified_at: null,
      entered_by: { not: userId },
    },
    data: verifyData(userId),
  });
  if (res.count > 0) {
    logGradeMutation(audit, tenantId, userId, 'UPDATE', id, {
      operation: 'publish',
    });
  }
}

/**
 * Single publish: refuse the unverified grade's preparer, then require the
 * assessment to be approved, then the compare-and-set. A verified grade is a
 * no-op re-publish and skips the approval check.
 */
export async function publishSingleGradeChecked(
  prisma: PrismaService,
  audit: AuditService,
  grade: {
    id: string;
    assessment_id: string;
    verified_at: Date | null;
    entered_by: string;
  },
  tenantId: string,
  userId: string,
): Promise<void> {
  assertNotPreparerOfUnverified(grade, userId);
  if (!grade.verified_at) {
    await assertAssessmentsApprovedForPublish(
      prisma,
      [grade.assessment_id],
      tenantId,
    );
  }
  await publishGradeCas(prisma, audit, grade.id, tenantId, userId);
}

/**
 * Bulk publish with the preparer refusal. The whole batch is refused when any
 * unverified grade in it was entered by the actor; otherwise the CAS runs.
 */
export async function publishGradesBulkChecked(
  prisma: PrismaService,
  audit: AuditService,
  ids: string[],
  tenantId: string,
  userId: string,
) {
  await assertNoPreparerInBulkPublish(prisma, ids, tenantId, userId);
  return publishGradesBulkCas(prisma, audit, ids, tenantId, userId);
}

/**
 * Bulk publish. verified_at:null in the WHERE so an already-verified grade in
 * the batch is skipped, not re-stamped — provenance immutability, parity with
 * publishGradeCas. The publish audit is written only after the CAS returns with
 * rows changed (INV-CONC-044): a throw or a zero-row CAS records nothing.
 */
export async function publishGradesBulkCas(
  prisma: PrismaService,
  audit: AuditService,
  ids: string[],
  tenantId: string,
  userId: string,
) {
  const res = await prisma.grades.updateMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      deleted_at: null,
      verified_at: null,
      entered_by: { not: userId },
    },
    data: verifyData(userId),
  });
  if (res.count > 0) {
    logGradeMutation(audit, tenantId, userId, 'UPDATE', 'bulk', {
      operation: 'publish',
      gradeIds: ids,
    });
  }
  return res;
}
