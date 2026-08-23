import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { deleteAssessmentWithoutGrades } from '../assessments/assessment-delete-guard';
import { AuthorizedAssessmentScope } from '../assessments/assessment-edit-cas';

export function deleteGradesAssessment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  authorizedScope?: AuthorizedAssessmentScope,
) {
  return deleteAssessmentWithoutGrades(
    prisma,
    id,
    tenantId,
    () =>
      new DomainException(
        ErrorCode.GRADE_ASSESSMENT_NOT_FOUND,
        `Assessment ${id} not found`,
        { assessmentId: id },
      ),
    authorizedScope,
  );
}
