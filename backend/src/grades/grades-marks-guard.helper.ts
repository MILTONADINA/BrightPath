import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Reject marks_obtained above the assessment's max_marks (percentage > 100% +
 * Decimal overflow). The create + upsert paths enforce this; PATCH /grades/:id
 * (the generic update) bypassed it, so this guard is shared by both the create
 * and the update routes. A missing/unknown assessment skips the throw (the
 * lenient create behaviour). Returns the assessment's max_marks (or null) so the
 * create path can reuse it for the percentage without a second query.
 */
export async function assertGradeMarksWithinAssessmentMax(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  marksObtained: number,
): Promise<number | null> {
  const assessment = await prisma.assessments.findFirst({
    where: { id: assessmentId, tenant_id: tenantId },
    select: { max_marks: true },
  });
  if (assessment && marksObtained > assessment.max_marks) {
    throw new DomainException(
      ErrorCode.GRADE_OUT_OF_RANGE,
      `Marks obtained (${marksObtained}) cannot exceed assessment max marks (${assessment.max_marks})`,
      { marksObtained, maxMarks: assessment.max_marks },
    );
  }
  return assessment?.max_marks ?? null;
}
