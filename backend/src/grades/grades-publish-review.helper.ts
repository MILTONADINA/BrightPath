import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { assertGradesReviewable } from '../hod/grade-review-target.helper';
import { GRADE_PUBLISH_CAPABILITIES } from '../hod/hod-grade-verify-capability.helper';

/**
 * POST /grades/:id/publish and POST /grades/publish-bulk stamp verified_by and
 * verified_at (the approval evidence) and make the grade the published value in
 * one act. A role label (TEACHER, HOD, ADMIN, ...) used to admit it; now the
 * principal needs BOTH BP-GRADE-APPROVE-001 and BP-GRADE-PUBLISH-001 in the
 * school of every grade's subject department (feature 01 Write scope: "none
 * implies another"; FR-008: "omitting a stage MUST never auto-approve it"),
 * must not have entered any of them (FR-014), and is decided BEFORE the
 * existing ownership check so a sibling-school grade and a missing grade give
 * the same RESOURCE.NOT_FOUND body (grade-review-target.helper).
 */
export function assertGradesPublishable(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  gradeIds: readonly string[],
): Promise<string[]> {
  return assertGradesReviewable(
    prisma,
    tenantId,
    { userId: principalId },
    gradeIds,
    {
      capabilities: GRADE_PUBLISH_CAPABILITIES,
      notFound: () =>
        new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'One or more grades were not found',
        ),
    },
  );
}
