import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * Canonical profile target predicate for an organization-authorized route.
 * `organization_id` is the applied ownership column; a NULL target is not a
 * tenant-wide authority grant and must not be adopted by a school-scoped role.
 */
export function profileOrganizationAuthorityWhere(
  scope: ActorOrganizationScope | undefined,
): Record<string, unknown> {
  if (scope?.tenantWide) return {};
  return { organization_id: { in: scope?.organizationIds ?? [] } };
}
