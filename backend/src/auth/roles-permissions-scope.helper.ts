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

function ownActions(
  permissions: Record<string, string[]>,
  key: string,
): readonly string[] {
  if (!Object.prototype.hasOwnProperty.call(permissions, key)) return [];
  const actions = permissions[key];
  return Array.isArray(actions) ? actions : [];
}

/**
 * BPB-SECURITY-PRINCIPAL-THREAT US-82.1 (BP-BLUEPRINT-0416/0417): the roles
 * whose matrix entry covers (entityType, action). The check is ADVISORY: it
 * reports whether an existing live grant covers the pair and creates nothing.
 *
 * Fails closed (no role, so the caller skips the DB and denies) when the
 * action or entity type is missing or blank. Only the matrix's OWN keys count:
 * an unknown role is never in the result, and an inherited key such as
 * `constructor` or `__proto__` is not an entity. Nothing else on the request
 * body (a document status, an "approved" heading, a journey label) is read.
 */
export function permittedRolesForCheck(
  matrix: Record<string, Record<string, string[]>>,
  check: { action?: unknown; entityType?: unknown },
): string[] {
  const { action, entityType } = check;
  if (typeof action !== 'string' || action.trim().length === 0) return [];
  if (typeof entityType !== 'string' || entityType.trim().length === 0) {
    return [];
  }
  return Object.keys(matrix).filter((role) => {
    const permissions = matrix[role];
    const wildcard = ownActions(permissions, '*');
    const entity = ownActions(permissions, entityType);
    return (
      wildcard.includes('*') ||
      wildcard.includes(action) ||
      entity.includes('*') ||
      entity.includes(action)
    );
  });
}
