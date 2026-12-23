import { ForbiddenException, Logger } from '@nestjs/common';
import { APP_ROLES, getStaffRoles, type AppRole } from '../auth/app-roles';
import {
  scopeCoversOrganization,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { TERTIARY_STRUCTURE_ROLES } from './university-tertiary-roles';

/** Route admission only, so RolesGuard can load the caller's school rows.
 * Named-approver grants and record ownership still decide in the services.
 * Every role but vendor, platform administrator, parent and student.
 */
export const GOVERNANCE_ROUTE_ROLES: readonly AppRole[] = [
  ...getStaffRoles(),
  APP_ROLES.OWNER,
  APP_ROLES.SCHOOL_OWNER,
  APP_ROLES.ORG_ADMIN,
];

/** Who may propose an institution policy: the structure roles of feature 62. */
export const POLICY_PROPOSER_ROLES = TERTIARY_STRUCTURE_ROLES;

/** The proposing role row itself must be effective in the target school; a
 * row for another school, or another role in this school, donates nothing.
 */
export function requirePolicyProposer(
  context: UniversityAuthorizationContext,
  organizationId: string,
): void {
  const scope = scopeFromRoleRowsForCapabilities(
    context.roleRows,
    POLICY_PROPOSER_ROLES,
  );
  if (scopeCoversOrganization(scope, organizationId)) return;
  new Logger('UniversityPolicyProposer').warn(
    'UNIVERSITY_POLICY_PROPOSER_REQUIRED',
  );
  throw new ForbiddenException({ code: 'UNIVERSITY_POLICY_PROPOSER_REQUIRED' });
}
