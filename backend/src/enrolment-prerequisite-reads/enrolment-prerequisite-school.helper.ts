import { UnprocessableEntityException } from '@nestjs/common';
import type { SchoolCapabilityClient } from '../auth/role-grants/school-capability-grants.helper';
import { enrolmentGrantScope } from '../enrolment-create/enrolment-grant-scope.helper';

/**
 * FR-021 and feature 53 FR-004: the school of the prerequisite reads comes from
 * the caller's own current grants and is never named by the caller. With grants
 * at more than one school there is nothing to derive it from, so the read is
 * refused: it never picks one and never answers for several.
 */
export async function soleEnrolmentSchool(
  prisma: SchoolCapabilityClient,
  tenantId: string,
  actorId: string,
): Promise<string> {
  const scope = await enrolmentGrantScope(prisma, tenantId, actorId);
  if (scope.organizationIds.length !== 1) {
    throw new UnprocessableEntityException({
      code: 'ENROLMENT_SCHOOL_AMBIGUOUS',
      message:
        'Your enrolment grants cover more than one school, so this read cannot tell which school you mean',
    });
  }
  return scope.organizationIds[0];
}
