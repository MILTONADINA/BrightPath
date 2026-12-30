import {
  Logger,
  SetMetadata,
  type ExecutionContext,
  type HttpException,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { ActorRoleRow } from '../../common/organization-scope.helper';
import { isImpersonatedRequest } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import { getNamedOrganizationIds } from '../authorization-snapshot.helper';
import { authzDenialLogLine } from '../authz-denial-log.helper';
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

/** What a handler declares: where it acts, and how it says no. */
export interface StaffGrantDeclaration {
  school: RouteSchool;
  /**
   * The body the route already answers a caller it does not admit. Thrown for a
   * sibling school, an unknown one, no grant and a support session alike, so the
   * role gate never says whether a school exists.
   */
  refuse: () => HttpException;
}

export type StaffGrantRequest = RoleScopedRequest & {
  /** Set only when the request was admitted on a staff role grant. */
  staffGrantSchool?: string;
};

/**
 * Feature 30 FR-073: where the role gate would refuse, a live staff role grant
 * at the route's school admits. Only on a handler whose own check follows and
 * whose queries have been read; the staff grant census lists every one.
 */
export const AdmitsStaffByGrant = (
  school: RouteSchool,
  refuse: () => HttpException,
) => SetMetadata(STAFF_GRANT_ROUTE, { school, refuse });

const isDeclaration = (value: unknown): value is StaffGrantDeclaration =>
  typeof (value as StaffGrantDeclaration | undefined)?.school === 'function' &&
  typeof (value as StaffGrantDeclaration).refuse === 'function';

/** Why a declared route does not admit; written to the denial log only. */
type StaffGrantRefusal =
  | 'SUPPORT_SESSION'
  | 'TENANT_UNRESOLVED'
  | 'SCHOOL_UNRESOLVED'
  | 'SCHOOL_MISMATCH'
  | 'NO_STAFF_GRANT_AT_SCHOOL';

/** The guard's own log context: these are its denials. */
const denials = new Logger('RolesGuard');

/** Makes the grant holder of the route's school the caller, or says why not. */
async function admit(
  prisma: PrismaService,
  school: RouteSchool,
  request: RoleScopedRequest,
  { userId, tenantId }: { userId: string; tenantId: string | undefined },
): Promise<StaffGrantRefusal | null> {
  if (isImpersonatedRequest(request)) return 'SUPPORT_SESSION';
  if (!tenantId) return 'TENANT_UNRESOLVED';
  const organizationId = await school({ request, prisma, tenantId });
  if (!organizationId) return 'SCHOOL_UNRESOLVED';
  // Every school the request names must be the one the membership is shown for.
  const named = getNamedOrganizationIds(request, []);
  if (named.some((id) => id !== organizationId)) return 'SCHOOL_MISMATCH';
  const staff = await isStaffMemberOfSchool(
    tenantId,
    organizationId,
    userId,
    new Date(),
    prisma,
  );
  if (!staff) return 'NO_STAFF_GRANT_AT_SCHOOL';
  request.tenantId = tenantId;
  request.organizationScope = {
    tenantWide: false,
    organizationIds: [organizationId],
  };
  request.authorizedRoleRows = [];
  (request as StaffGrantRequest).staffGrantSchool = organizationId;
  return null;
}

/**
 * False on a handler that declares nothing. On a declared one the caller is
 * admitted or answered the route's own refusal, and the denial is logged as the
 * guard logs one; a support session is never admitted.
 */
export async function admitStaffByGrant(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  principal: { userId: string; tenantId: string | undefined },
): Promise<boolean> {
  const declared = deps.reflector.getAllAndOverride<unknown>(
    STAFF_GRANT_ROUTE,
    [context.getHandler()],
  );
  if (!isDeclaration(declared)) return false;
  const reason = await admit(deps.prisma, declared.school, request, principal);
  if (reason === null) return true;
  denials.warn(authzDenialLogLine(request, reason));
  throw declared.refuse();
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
