import type { RoleScopedRequest } from '../auth/roles.guard';
import { isAdmittedBySchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { requestRoleScope } from '../common/request-identity';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { BadRequestException } from '@nestjs/common';

/**
 * The one school a grade level is written to: the named one, or the person's
 * single granted school. The grant door has already refused a named school
 * outside `granted`; this keeps the write inside it whatever the caller.
 */
export function grantedGradeSchool(
  granted: readonly string[],
  requested: string | null | undefined,
): string {
  const school = requested ?? (granted.length === 1 ? granted[0] : undefined);
  if (!school || !granted.includes(school)) {
    throw new BadRequestException(
      'Name the school the grade level belongs to.',
    );
  }
  return school;
}

/** The school scope of a grade-level list the named grant admitted, if it did. */
function grantedListScope(req: RoleScopedRequest) {
  return isAdmittedBySchoolGrant(req) ? requestRoleScope(req) : undefined;
}

/** The tenant and granted schools of a create; a request with no actor fails. */
function grantedCreateTarget(req: RoleScopedRequest): [string, string[]] {
  requireActorId(req.user?.sub);
  return [requireTenantId(req.tenantId), requestRoleScope(req).organizationIds];
}

/** What the grade-level controller reads from a request. */
export const grantedGrade = {
  create: grantedCreateTarget,
  list: grantedListScope,
};
