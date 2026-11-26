import { currentSchoolRoleGrants } from '../auth/role-grants/current-school-role-grants.helper';
import type { SchoolCapabilityClient } from '../auth/role-grants/school-capability-grants.helper';
import {
  resolveActorRoleRows,
  type ActorRoleRow,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';
import { isImpersonatedRequest } from '../common/request-identity';

/**
 * FR-015 (BP-ACCOUNT-MULTITENANT-001): the live rows a principal's contexts
 * are derived from. Two sources, both read fresh for THIS request and both
 * predicated on the session tenant:
 *  - its user_roles label rows (unchanged; never dropped);
 *  - its CURRENT school role grants (OWNER-GRANT-001), read through the same
 *    grant-store helper SchoolCapabilityGuard uses: ACTIVE, effective now,
 *    unrevoked, SCHOOL scope at an active leaf school of the session tenant.
 * An invited, grant-only school administrator (no user_roles label) therefore
 * gets its granted school as a context. Grants are never read for an
 * impersonated subject (same rule as SchoolCapabilityGuard): an impersonated
 * request lists the label rows only.
 */

type ContextRowRequest = Parameters<typeof isImpersonatedRequest>[0];

export async function resolveIdentityContextRows(
  prisma: UserRoleScopeReader & SchoolCapabilityClient,
  tenantId: string,
  principalId: string,
  req: ContextRowRequest,
): Promise<ActorRoleRow[]> {
  const labels = await resolveActorRoleRows(prisma, tenantId, principalId);
  if (isImpersonatedRequest(req)) return labels;
  const grants = await currentSchoolRoleGrants(prisma, tenantId, principalId);
  const seen = new Set<string>();
  const granted: ActorRoleRow[] = [];
  for (const grant of grants) {
    const key = `${grant.role}\u0000${grant.organizationId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    granted.push({ role: grant.role, organization_id: grant.organizationId });
  }
  return [...labels, ...granted];
}
