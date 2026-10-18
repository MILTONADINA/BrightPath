import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Prisma fragment for a target whose authority belongs to one school. */
export function organizationAuthorityWhere(
  scope: ActorOrganizationScope | undefined,
): Record<string, unknown> {
  if (scope?.tenantWide) return {};
  return { organization_id: { in: scope?.organizationIds ?? [] } };
}
