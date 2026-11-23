import { ForbiddenException } from '@nestjs/common';
import {
  grantSchools,
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
} from '../auth/role-grants/school-capability-grants.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

export const ENROLMENT_CREATE_CAPABILITY = 'BP-ENROLMENT-CREATE-001' as const;

/** OWNER-GRANT-001: current school grants, never user_roles labels. */
export async function enrolmentGrantScope(
  prisma: SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
): Promise<ActorOrganizationScope> {
  const grants = await schoolCapabilityGrants(prisma, {
    tenantId,
    principalId,
    capabilities: [ENROLMENT_CREATE_CAPABILITY],
  });
  const organizationIds = grantSchools(grants);
  if (organizationIds.length === 0) {
    throw new ForbiddenException(
      'The capability for this operation is not granted.',
    );
  }
  return { tenantWide: false, organizationIds };
}
