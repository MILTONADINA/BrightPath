/**
 * Feature 62 ITEM44-LEVEL-GRANTS (PROVISIONAL): the grant door of the
 * school-wide level reads (feature 30 FR-072c). The role door is unchanged.
 */
import {
  AdmitsSchoolGrant,
  isAdmittedBySchoolGrant,
} from '../auth/role-grants/school-grant-door.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

export type InstitutionLevelId =
  'pre_primary' | 'primary' | 'junior_secondary' | 'secondary';

export const InstitutionLevelRead = (level: InstitutionLevelId) =>
  AdmitsSchoolGrant(`institution.${level}.read`);

/**
 * The extra service argument of a grant-admitted read: the schools the grant
 * answers. Empty when a role row admitted the request, so the service derives
 * the scope from the caller's rows as before.
 */
export function grantedSchoolScope(
  request: RoleScopedRequest,
): [ActorOrganizationScope] | [] {
  return isAdmittedBySchoolGrant(request) && request.organizationScope
    ? [request.organizationScope]
    : [];
}
