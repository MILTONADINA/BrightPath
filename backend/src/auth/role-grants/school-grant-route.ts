import { type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import { isImpersonatedRequest } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import { getNamedOrganizationIds } from '../authorization-snapshot.helper';
import type { RoleScopedRequest } from '../roles.guard';
import type { RoleCapability } from './first-school-role.catalogue';
import { schoolCapabilityGrants } from './school-capability-grants.helper';

export const SCHOOL_GRANT_ROUTE = 'schoolGrantRoute';

/**
 * Feature 30 FR-095: where the role gate would refuse, a live school grant
 * holding `capability` at the school the body names as `organization_id`
 * admits. Declared per handler; the handler must keep its queries inside
 * `request.organizationScope`.
 */
export const AdmitsBySchoolGrant = (capability: RoleCapability) =>
  SetMetadata(SCHOOL_GRANT_ROUTE, capability);

/** Set only when a school grant admitted: the one school it admitted for. */
export type SchoolGrantRequest = RoleScopedRequest & {
  schoolGrantSchool?: string;
};

/**
 * False leaves the role gate's own refusal in place, so a sibling school, an
 * unknown one and no grant answer alike. Guards run before validation, so the
 * school is type-checked here.
 */
export async function admitSchoolGrant(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  principal: { userId: string; tenantId: string | undefined },
): Promise<boolean> {
  const capability = deps.reflector.getAllAndOverride<
    RoleCapability | undefined
  >(SCHOOL_GRANT_ROUTE, [context.getHandler()]);
  const { userId, tenantId } = principal;
  if (!capability || !tenantId || isImpersonatedRequest(request)) return false;
  const body = request.body as { organization_id?: unknown } | undefined;
  const school = body?.organization_id;
  if (typeof school !== 'string' || !isUUID(school)) return false;
  // Every school the request names must be the one the grant is shown for.
  const named = getNamedOrganizationIds(request, []);
  if (named.some((id) => id !== school.toLowerCase())) return false;
  const grants = await schoolCapabilityGrants(deps.prisma, {
    tenantId,
    principalId: userId,
    capabilities: [capability],
  });
  if (!grants.some((grant) => grant.organizationId === school)) return false;
  request.tenantId = tenantId;
  request.organizationScope = { tenantWide: false, organizationIds: [school] };
  request.authorizedRoleRows = [];
  (request as SchoolGrantRequest).schoolGrantSchool = school;
  return true;
}
