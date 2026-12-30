import { SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { studentIdsOf } from '../../common/guards/zero-role-staff-proof';
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import { identityRelationshipsEnabled } from '../../identity/learner-relationship-live-set.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
} from '../../identity/learner-relationship-path-narrowing.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { APP_ROLES } from '../app-roles';
import { getNamedOrganizationIds } from '../authorization-snapshot.helper';
import type { RoleScopedRequest } from '../roles.guard';

export const GUARDIAN_ROUTE = 'guardianRoute';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type GuardianRequest = RoleScopedRequest & {
  /** Set only when the request was admitted on a guardian relationship. */
  guardianSchool?: string;
};

/** The one school a relationship admission was decided for, if that admitted. */
export const onlySchool = (req: object): string | undefined =>
  (req as GuardianRequest).guardianSchool;

/**
 * The roles that admitted a read and, only for a relationship admission, the
 * school it is confined to: a label caller passes exactly what it did before.
 */
export const readerOf = (req: {
  authorizedRoles?: string[];
  userRoles?: string[];
}): [roles: string[], onlySchool?: string] => {
  const roles = req.authorizedRoles ?? req.userRoles ?? [];
  const school = onlySchool(req);
  return school ? [roles, school] : [roles];
};

/**
 * Feature 21 FR-018.a: where the role gate would refuse, a live guardian
 * relationship with the one learner the request names admits. Only on a handler
 * whose queries have been read; the guardian route census lists every one.
 */
export const AdmitsGuardian = () => SetMetadata(GUARDIAN_ROUTE, true);

export async function admitGuardian(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  { userId, tenantId }: { userId: string; tenantId: string | undefined },
): Promise<boolean> {
  const opted = deps.reflector.getAllAndOverride<boolean | undefined>(
    GUARDIAN_ROUTE,
    [context.getHandler()],
  );
  // PROVISIONAL actors: a release-restricted runtime stays closed to them, and
  // without the live relationship model no relationship is live.
  if (
    opted !== true ||
    !tenantId ||
    isReleaseRestrictedRuntime(process.env) ||
    !identityRelationshipsEnabled()
  )
    return false;
  const [studentId, ...others] = studentIdsOf(
    context.switchToHttp().getRequest<Parameters<typeof studentIdsOf>[0]>(),
  );
  if (!studentId || others.length > 0 || !UUID.test(studentId)) return false;
  const learner = await deps.prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true, current_status: true },
  });
  // A withdrawn or departed learner's record stays with staff.
  if (learner?.current_status !== 'active') return false;
  const school = learner.organization_id;
  if (getNamedOrganizationIds(request, []).some((id) => id !== school))
    return false;
  const live = await learnerPathAllowed(
    deps.prisma,
    tenantId,
    [school],
    userId,
    studentId,
    GUARDIAN_PATH_PROJECTION,
  );
  if (!live) return false;
  request.tenantId = tenantId;
  request.organizationScope = {
    tenantWide: false,
    organizationIds: [school],
  };
  // The parent restriction every later check already knows, for this request
  // only, derived from the relationship: nothing is read or stored as a label.
  request.authorizedRoleRows = [
    { role: APP_ROLES.PARENT, organization_id: school },
  ];
  request.authorizedRoles = [APP_ROLES.PARENT];
  request.userRoles = [APP_ROLES.PARENT];
  (request as GuardianRequest).guardianSchool = school;
  return true;
}
