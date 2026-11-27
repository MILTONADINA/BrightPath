import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertAssessmentReadable,
  type AssessmentReadCaller,
} from '../assessments/assessment-read.helper';

export async function findGradesAssessment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller?: AssessmentReadCaller,
) {
  if (caller) await assertAssessmentReadable(prisma, id, tenantId, caller);
  const assessment = await prisma.assessments.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!assessment) {
    throw new DomainException(
      ErrorCode.GRADE_ASSESSMENT_NOT_FOUND,
      `Assessment ${id} not found`,
      { assessmentId: id },
    );
  }
  return assessment;
}
