import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Separation of duties for assessment approval (BP-GRADE-APPROVE-001, feature-01
 * US-01.8 / FR-008). A person who entered any live grade of an assessment may not
 * approve, verify or release that assessment, whichever role they hold: entering
 * a mark is not a review. Rejecting (sending back to draft) is not an approval
 * and stays open to anyone authorized. The message names no grade or learner.
 */
const SELF_APPROVAL_REFUSED =
  'The preparer of this assessment cannot approve or release its grades';

export async function assertNotPreparerOfAssessment(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  userId: string,
): Promise<void> {
  const own = await prisma.grades.findFirst({
    where: {
      assessment_id: assessmentId,
      tenant_id: tenantId,
      deleted_at: null,
      entered_by: userId,
    },
    select: { id: true },
  });
  if (own) throw new ForbiddenException(SELF_APPROVAL_REFUSED);
}
