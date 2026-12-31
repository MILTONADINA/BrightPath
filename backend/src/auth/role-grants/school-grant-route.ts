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

interface SchoolGrantDeclaration {
  readonly capability: RoleCapability;
  /** The body field that names the school. */
  readonly schoolField: 'organization_id' | 'organizationId';
}

/**
 * Feature 30 FR-095, FR-096: where the role gate would refuse, a live school
 * grant holding `capability` at the school the body names in `schoolField`
 * admits. Declared per handler; the handler must keep its queries inside
 * `request.schoolGrantSchool`, which only this path sets.
 */
export const AdmitsBySchoolGrant = (
  capability: RoleCapability,
  schoolField: SchoolGrantDeclaration['schoolField'] = 'organization_id',
) => SetMetadata(SCHOOL_GRANT_ROUTE, { capability, schoolField });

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
  const declared = deps.reflector.getAllAndOverride<
    SchoolGrantDeclaration | undefined
  >(SCHOOL_GRANT_ROUTE, [context.getHandler()]);
  const { userId, tenantId } = principal;
  if (!declared || !tenantId || isImpersonatedRequest(request)) return false;
  const { capability, schoolField } = declared;
  const body = request.body as Record<string, unknown> | undefined;
  const school = body?.[schoolField];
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
