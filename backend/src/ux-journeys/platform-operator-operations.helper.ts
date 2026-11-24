import {
  ROLE_CAPABILITIES,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';
import {
  livePlatformRoleGrants,
  type RoleGrantClient,
} from '../auth/role-grants/role-grant.resolver';

/**
 * INV-AUTHZ-044 / INV-AUTHZ-046: the operations a live platform-operator grant
 * admits, kept only for operations the surface actually publishes.
 *
 * A platform-operator grant is written PLATFORM scope with no tenant and no
 * organization (bootstrap-platform-operator CLI), and
 * schoolCapabilityGrants reads SCHOOL-scope rows only (and drops the
 * platform_operator role outright). So the operator's projection answered
 * nothing, and /platform-admin/platform-grants told the one principal that
 * holds BP-GRANT-ISSUE-001 in operator scope that management "is not available
 * for this account" (PlatformGrantsPage.tsx). The authority is the same live
 * grant the backend reads, never a role label; this only decides which of that
 * grant's operations the navigation may offer.
 */
export async function platformOperatorOperations(
  client: RoleGrantClient,
  input: {
    principalId: string;
    published: ReadonlySet<string>;
    now?: Date;
  },
): Promise<ReadonlySet<RoleCapability>> {
  const held = ROLE_CAPABILITIES.platform_operator.filter((id) =>
    input.published.has(id),
  );
  if (held.length === 0) return new Set();
  const grants = await livePlatformRoleGrants(client, {
    principalId: input.principalId,
    now: input.now ?? new Date(),
  });
  return grants.length === 0 ? new Set() : new Set(held);
}
