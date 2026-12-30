import {
  ROLE_CAPABILITIES,
  SCHOOL_ROLES,
  type RoleCapability,
} from './first-school-role.catalogue';
import {
  liveSchoolGrantRows,
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
  type SchoolCapabilityGrant,
  type SchoolGrantRead,
} from './school-capability-grants.helper';

/**
 * ADR-006 / BP-ACCOUNT-MULTITENANT-001: the ONE "current school role grants of
 * this principal in this tenant" read. Both GET /identity/contexts
 * (resolveIdentityContextRows) and GET /auth/roles (grant_schools) answer
 * from it (currentSchoolGrantRead, which keeps the read's completeness flag),
 * so they can never disagree on which grant is live. The predicate
 * is the grant-store helper SchoolCapabilityGuard uses: ACTIVE, effective
 * now, unrevoked, SCHOOL scope of THIS principal and tenant, at an active,
 * unarchived leaf school (type 'school', never a group root) of the tenant.
 */

/** Every capability any school-scoped role holds, so every current grant answers. */
export const SCHOOL_ROLE_CAPABILITIES: readonly RoleCapability[] = [
  ...new Set(SCHOOL_ROLES.flatMap((role) => [...ROLE_CAPABILITIES[role]])),
];

/** Every school role that holds at least one capability (the read's role set). */
const SCHOOL_GRANT_ROLES = SCHOOL_ROLES.filter(
  (role) => ROLE_CAPABILITIES[role].length > 0,
);

/**
 * The same current-grant read as `currentSchoolRoleGrants`, returned as rows
 * (one per live grant) so ONE read in a request can answer both the ADR-007
 * leaf school and, via `schoolCapabilityGrantsFrom`, SchoolCapabilityGuard.
 */
export function currentSchoolGrantRead(
  client: SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
): Promise<SchoolGrantRead> {
  return liveSchoolGrantRows(client, {
    tenantId,
    principalId,
    roles: SCHOOL_GRANT_ROLES,
  });
}

export function currentSchoolRoleGrants(
  client: SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
): Promise<SchoolCapabilityGrant[]> {
  return schoolCapabilityGrants(client, {
    tenantId,
    principalId,
    capabilities: SCHOOL_ROLE_CAPABILITIES,
  });
}
