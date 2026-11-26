import {
  ROLE_CAPABILITIES,
  SCHOOL_ROLES,
  type RoleCapability,
} from './first-school-role.catalogue';
import {
  schoolCapabilityGrants,
  type SchoolCapabilityClient,
  type SchoolCapabilityGrant,
} from './school-capability-grants.helper';

/**
 * ADR-006 / BP-ACCOUNT-MULTITENANT-001: the ONE "current school role grants of
 * this principal in this tenant" read. Both GET /identity/contexts
 * (resolveIdentityContextRows) and GET /auth/roles (grant_schools) answer
 * from it, so they can never disagree on which grant is live. The predicate
 * is the grant-store helper SchoolCapabilityGuard uses: ACTIVE, effective
 * now, unrevoked, SCHOOL scope of THIS principal and tenant, at an active,
 * unarchived leaf school (type 'school', never a group root) of the tenant.
 */

/** Every capability any school-scoped role holds, so every current grant answers. */
export const SCHOOL_ROLE_CAPABILITIES: readonly RoleCapability[] = [
  ...new Set(SCHOOL_ROLES.flatMap((role) => [...ROLE_CAPABILITIES[role]])),
];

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
