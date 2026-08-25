import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  scopeFromRoleRows,
  type ActorOrganizationScope,
  type ActorRoleRow,
} from '../common/organization-scope.helper';

/**
 * INV-AUTHZ-022: the tenant, subject and grants below are the single immutable
 * authorization snapshot produced by SupabaseStrategy + RolesGuard. University
 * services consume this object instead of re-reading a mutable profile tenant.
 */
export interface UniversityAuthorizationContext {
  readonly tenantId: string;
  readonly userId: string;
  readonly roleRows: readonly ActorRoleRow[];
  readonly organizationScope: ActorOrganizationScope;
}

export function universityAuthorizationContext(
  request: RoleScopedRequest,
): UniversityAuthorizationContext {
  const tenantId = request.user?.tenant_id;
  const userId = request.user?.sub;
  const roleRows = request.authorizedRoleRows;
  if (!tenantId || !userId || !roleRows?.length) {
    throw new ForbiddenException('University authorization context is missing');
  }

  const immutableRows = roleRows.map((row) =>
    Object.freeze({
      role: row.role,
      organization_id: row.organization_id ?? null,
    }),
  );
  const scope = scopeFromRoleRows(immutableRows);
  return Object.freeze({
    tenantId,
    userId,
    roleRows: Object.freeze(immutableRows),
    organizationScope: Object.freeze({
      tenantWide: scope.tenantWide,
      organizationIds: Object.freeze([...scope.organizationIds]),
    }) as ActorOrganizationScope,
  });
}

export function universityOrganizationWhere(
  context: UniversityAuthorizationContext,
  column = 'organization_id',
): Record<string, unknown> {
  return context.organizationScope.tenantWide
    ? {}
    : { [column]: { in: context.organizationScope.organizationIds } };
}

export function universityRoleNames(
  context: UniversityAuthorizationContext,
): string[] {
  return [...new Set(context.roleRows.map((row) => row.role))];
}
