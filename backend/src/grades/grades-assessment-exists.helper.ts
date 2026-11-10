import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { type AssessmentCaller } from '../assessments/assessment-ownership';
import { assertAssessmentReadable } from '../assessments/assessment-read.helper';
import { assertNotPreparerOfAssessment } from './grades-approval-preparer.helper';
import { transitionAssessmentWithGradeLock } from './grades-assessment-transition.helper';

/**
 * Loads one tenant-scoped assessment for a grades workflow action. When the
 * action approves or releases the assessment (`approverId` given), the actor
 * must not be the preparer of its grades (BP-GRADE-APPROVE-001). Reads and
 * rejections pass no approverId and are not refused for having entered marks.
 */
export async function findWorkflowAssessment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller?: AssessmentCaller,
  approverId?: string,
) {
  if (caller) {
    await assertAssessmentReadable(prisma, id, tenantId, caller);
  }
  const found = await prisma.assessments.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!found)
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      `Assessment ${id} not found`,
      { assessmentId: id },
    );
  if (approverId !== undefined) {
    await assertNotPreparerOfAssessment(prisma, id, tenantId, approverId);
  }
  return found;
}

/**
 * Atomic compare-and-set: flip the assessment to `to` only if it is still in
 * one of the expected source states `from`. A concurrent transition makes the
 * write count===0 -> 409 (no double-flip).
 */
export function transitionWorkflowAssessment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  from: (string | null)[],
  to: string,
  releasedBy?: string,
) {
  return transitionAssessmentWithGradeLock(prisma, {
    id,
    tenantId,
    from,
    to,
    releasedBy,
  });
}
