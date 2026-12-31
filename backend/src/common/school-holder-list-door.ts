import { SetMetadata, type ExecutionContext, Logger } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  assertNamedSchoolsGranted,
  assertNoSuppliedTenantMismatch,
} from '../auth/role-grants/school-capability-scope.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import { isImpersonatedRequest } from './request-identity';

/**
 * PROVISIONAL (CTO 2026-12-31): the grade-level and class reads of the academic
 * screens also admit a live school grant of the cohort capability, where the
 * role gate would refuse. Role holders keep the answer they had; a grant holder
 * reads only the granted schools, and only the columns below. A support session
 * is never admitted.
 */
export const COHORT_HOLDER_DOOR = 'cohortHolderReadDoor';
export const AdmitsCohortHolder = () => SetMetadata(COHORT_HOLDER_DOOR, true);

type HeldRequest = RoleScopedRequest & { heldSchools?: readonly string[] };

const denials = new Logger('RolesGuard');

export async function admitCohortHolder(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  principal: { userId: string; tenantId: string | undefined },
): Promise<boolean> {
  const declared = deps.reflector.getAllAndOverride<boolean | undefined>(
    COHORT_HOLDER_DOOR,
    [context.getHandler()],
  );
  const { userId: principalId, tenantId } = principal;
  if (!declared || !tenantId || isImpersonatedRequest(request)) return false;
  assertNoSuppliedTenantMismatch(
    request as never,
    tenantId,
    principalId,
    denials,
  );
  const grantedSchools = grantSchools(
    await schoolCapabilityGrants(deps.prisma, {
      tenantId,
      principalId,
      capabilities: ['BP-ACADEMIC-COHORT-001'],
    }),
  );
  if (grantedSchools.length === 0) return false;
  await assertNamedSchoolsGranted(
    deps.prisma,
    request as never,
    {
      tenantId,
      principalId,
      grantedSchools,
      relationshipAuthorizedParams: [],
    },
    denials,
  );
  request.tenantId = tenantId;
  request.authorizedRoleRows = [];
  request.organizationScope = {
    tenantWide: false,
    organizationIds: grantedSchools,
  };
  (request as HeldRequest).heldSchools = grantedSchools;
  return true;
}

export const HELD_GRADE_LEVEL_SELECT = {
  id: true,
  name: true,
  code: true,
  level: true,
  organization_id: true,
} as const;

export const HELD_CLASS_SELECT = {
  id: true,
  name: true,
  code: true,
  organization_id: true,
  academic_year_id: true,
  grade_level_id: true,
  capacity: true,
  is_active: true,
} as const;

/** The granted schools, or undefined when a role row admitted the request. */
export function heldSchools(req: object): string[] | undefined {
  const held = (req as HeldRequest).heldSchools;
  return held ? [...held] : undefined;
}
