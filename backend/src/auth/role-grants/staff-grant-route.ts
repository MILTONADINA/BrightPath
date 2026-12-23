import { SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { ActorRoleRow } from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { getNamedOrganizationIds } from '../authorization-snapshot.helper';
import type { RoleScopedRequest } from '../roles.guard';
import { isStaffMemberOfSchool } from './school-capability-holding.helper';

export const STAFF_GRANT_ROUTE = 'staffGrantRoute';

/**
 * The marker `reachRows` puts on a row for the admitted school. It is no app
 * role and no alias, so it satisfies no role test: only "a row at this school".
 */
export const STAFF_GRANT_ROW = 'staff_grant';

/** The school a request on the route acts in, looked up under the tenant. */
export type RouteSchool = (input: {
  request: RoleScopedRequest;
  prisma: PrismaService;
  tenantId: string;
}) => Promise<string | null>;

export type StaffGrantRequest = RoleScopedRequest & {
  /** Set only when the request was admitted on a staff role grant. */
  staffGrantSchool?: string;
};

/**
 * Feature 30 FR-073: where the role gate would refuse, a live staff role grant
 * at the route's school admits. Only on a handler whose capability check follows
 * and whose queries have been read; the staff grant census lists every one.
 */
export const AdmitsStaffByGrant = (school: RouteSchool) =>
  SetMetadata(STAFF_GRANT_ROUTE, school);

export async function admitStaffByGrant(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  principal: { userId: string; tenantId: string | undefined },
): Promise<boolean> {
  const school = deps.reflector.getAllAndOverride<RouteSchool | undefined>(
    STAFF_GRANT_ROUTE,
    [context.getHandler()],
  );
  const { userId, tenantId } = principal;
  if (typeof school !== 'function' || !tenantId) return false;
  const organizationId = await school({
    request,
    prisma: deps.prisma,
    tenantId,
  });
  if (!organizationId) return false;
  // Every school the request names must be the one the membership is shown for.
  const named = getNamedOrganizationIds(request, []);
  if (named.some((id) => id !== organizationId)) return false;
  const staff = await isStaffMemberOfSchool(
    tenantId,
    organizationId,
    userId,
    new Date(),
    deps.prisma,
  );
  if (!staff) return false;
  request.tenantId = tenantId;
  request.organizationScope = {
    tenantWide: false,
    organizationIds: [organizationId],
  };
  request.authorizedRoleRows = [];
  (request as StaffGrantRequest).staffGrantSchool = organizationId;
  return true;
}

/**
 * The rows for a lookup that answers "not found" unless the caller has one at
 * the record's school. For a label holder these are the guard's own rows.
 */
export function reachRows(request: {
  authorizedRoleRows?: readonly ActorRoleRow[];
}): ActorRoleRow[] {
  const rows = request.authorizedRoleRows ?? [];
  const school = (request as { staffGrantSchool?: string }).staffGrantSchool;
  return school
    ? [...rows, { role: STAFF_GRANT_ROW, organization_id: school }]
    : [...rows];
}
