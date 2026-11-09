import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Prisma fragment for a target whose authority belongs to one school. */
export function organizationAuthorityWhere(
  scope: ActorOrganizationScope | undefined,
): Record<string, unknown> {
  if (scope?.tenantWide) return {};
  return { organization_id: { in: scope?.organizationIds ?? [] } };
}

/**
 * INV-TENANCY-013: a global (NULL-tenant) grant answers only for the caller's own
 * identity. Another user's platform_admin row is never disclosed to a tenant
 * admin, so every other target is decided by the caller's tenant alone.
 */
export function permissionTenantClause(
  tenantId: string,
  targetUserId: string,
  callerUserId: string | undefined,
): Array<{ tenant_id: string | null }> {
  return targetUserId === callerUserId
    ? [{ tenant_id: tenantId }, { tenant_id: null }]
    : [{ tenant_id: tenantId }];
}
