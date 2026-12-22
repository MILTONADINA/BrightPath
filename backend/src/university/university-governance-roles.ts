import { ForbiddenException, Logger } from '@nestjs/common';
import { APP_ROLES, getAllRoles, type AppRole } from '../auth/app-roles';
import {
  scopeCoversOrganization,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { TERTIARY_STRUCTURE_ROLES } from './university-tertiary-roles';

const OUTSIDE_GOVERNANCE: ReadonlySet<AppRole> = new Set([
  APP_ROLES.VENDOR,
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.PARENT,
  APP_ROLES.STUDENT,
]);

/** Route admission only, so RolesGuard can load the caller's school rows.
 * Named-approver grants and record ownership still decide in the services.
 */
export const GOVERNANCE_ROUTE_ROLES: readonly AppRole[] = getAllRoles().filter(
  (role) => !OUTSIDE_GOVERNANCE.has(role),
);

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
