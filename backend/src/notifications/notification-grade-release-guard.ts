import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R67: only a genuinely-released assessment in the caller's tenant may fire a
 * grade-release fan-out. Grade-release is TEACHER/HOD-reachable, so without this
 * a teacher could POST any in-tenant or still-unpublished assessmentId and blast
 * a false/premature "Grades Released" push to everyone holding a grade on it —
 * and the fan-out's idempotency guard would then let that malicious first send
 * SUPPRESS the legitimate release. is_published tracks the grades-workflow
 * release state (published/verified/released) in lock-step.
 */
export async function assertAssessmentReleasable(
  prisma: PrismaService,
  tenantId: string,
  assessmentId: string,
): Promise<void> {
  const assessment = await prisma.assessments.findFirst({
    where: { id: assessmentId, tenant_id: tenantId },
    select: { id: true, is_published: true },
  });
  if (!assessment) throw new NotFoundException('Assessment not found');
  if (!assessment.is_published) {
    throw new ForbiddenException(
      'Grades for this assessment have not been released',
    );
  }
}
