import {
  ROLE_CAPABILITIES,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';
import {
  livePlatformRoleGrants,
  type RoleGrantClient,
} from '../auth/role-grants/role-grant.resolver';
import type {
  DeliverySurface,
  PublishedOperation,
} from '../common/graph-ux-journeys-policy-helper';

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

/**
 * The operation vocabulary the portal publishes for the PLATFORM scope. A
 * platform-operator grant carries no tenant, so no tenant release profile can
 * name its rows (ReleaseAuthorityProfileReader answers TENANT_UNKNOWN without
 * a tenant); the closed platform-operator catalogue entry is the scope's own
 * published set. It is still only a vocabulary: a row answers only while a
 * live PLATFORM grant of the principal backs it (feature-30 FR-001, FR-002).
 */
export const PLATFORM_SCOPE_PUBLISHED: ReadonlySet<string> = Object.freeze(
  new Set<string>(ROLE_CAPABILITIES.platform_operator),
);

/** The same vocabulary as release-catalogue entries: portal surface only. */
export const PLATFORM_SCOPE_PUBLISHED_OPERATIONS: readonly PublishedOperation[] =
  Object.freeze(
    [...PLATFORM_SCOPE_PUBLISHED]
      .sort()
      .map((operationId): PublishedOperation => ({
        operationId,
        surfaces: ['portal'] as DeliverySurface[],
      })),
  );

/**
 * GET /me/capabilities for a principal with NO tenant: the PLATFORM-scope
 * projection. Exactly the platform-operator operations the scope publishes
 * and a live PLATFORM grant backs; a tenant- or school-scoped row can never
 * enter, because the published set is the closed platform catalogue and the
 * grant read carries no tenant predicate at all (feature-30 LB-21: the
 * operator holds no school-content capability and is never issued in a
 * school). No live platform grant answers the empty set, never a refusal.
 */
export function platformScopeOperations(
  client: RoleGrantClient,
  input: { principalId: string; now?: Date },
): Promise<ReadonlySet<RoleCapability>> {
  return platformOperatorOperations(client, {
    principalId: input.principalId,
    published: PLATFORM_SCOPE_PUBLISHED,
    now: input.now,
  });
}
