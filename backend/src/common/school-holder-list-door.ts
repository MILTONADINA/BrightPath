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
 * PROVISIONAL (CTO 2026-12-31): the one-class read of the academic
 * screens also admits a live school grant of the cohort capability, where the
 * role gate would refuse. Role holders keep the answer they had; a grant holder
 * reads only the granted schools, and only the columns below. A support session
 * is never admitted.
 */
export const COHORT_HOLDER_DOOR = 'cohortHolderReadDoor';
export const AdmitsCohortHolder = () => SetMetadata(COHORT_HOLDER_DOOR, true);

/** Feature 30 AS-GL2, AS-GL3: the same door for the grade-level capability. */
export const LEVEL_HOLDER_DOOR = 'levelHolderReadDoor';
export const AdmitsLevelHolder = () => SetMetadata(LEVEL_HOLDER_DOOR, true);

const DOORS = [
  [COHORT_HOLDER_DOOR, 'BP-ACADEMIC-COHORT-001'],
  [LEVEL_HOLDER_DOOR, 'BP-ACADEMIC-LEVEL-001'],
] as const;

type HeldRequest = RoleScopedRequest & { heldSchools?: readonly string[] };

const denials = new Logger('RolesGuard');

export async function admitCohortHolder(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  principal: { userId: string; tenantId: string | undefined },
): Promise<boolean> {
  const door = DOORS.find(
    ([key]) =>
      deps.reflector.getAllAndOverride<boolean | undefined>(key, [
        context.getHandler(),
      ]) === true,
  );
  const { userId: principalId, tenantId } = principal;
  if (!door || !tenantId || isImpersonatedRequest(request)) return false;
  assertNoSuppliedTenantMismatch(request, tenantId, principalId, denials);
  const grantedSchools = grantSchools(
    await schoolCapabilityGrants(deps.prisma, {
      tenantId,
      principalId,
      capabilities: [door[1]],
    }),
  );
  if (grantedSchools.length === 0) return false;
  await assertNamedSchoolsGranted(
    deps.prisma,
    request,
    {
      tenantId,
      principalId,
      grantedSchools,
      relationshipAuthorizedParams: [],
    },
    denials,
  );
  // AS-GL2, AS-GL3: a named acting school narrows a holder of several.
  const acting =
    door[0] === LEVEL_HOLDER_DOOR
      ? request.headers?.['x-school-id']
      : undefined;
  const schools = acting
    ? grantedSchools.filter((id) => id === acting)
    : grantedSchools;
  request.tenantId = tenantId;
  request.authorizedRoleRows = [];
  request.organizationScope = {
    tenantWide: false,
    organizationIds: schools,
  };
  (request as HeldRequest).heldSchools = schools;
  return true;
}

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
