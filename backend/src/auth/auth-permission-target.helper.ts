import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  callerMayEvaluateOthers,
  PERMISSION_ADMIN_ROLES,
} from './permission-check.policy';

export type PermissionRoleRow = {
  role: string;
  organization_id: string | null;
};

/**
 * Roles a permission check is evaluated against. A non-admin caller (or one
 * naming themselves) is answered for the caller, as before. An admin naming
 * another subject is answered for that subject, scoped to the caller tenant;
 * with no tenant to scope the lookup it is refused, never answered with the
 * caller's own roles (INV-TENANCY-012).
 */
export async function resolvePermissionCheckRoles(
  prisma: PrismaService,
  callerRows: PermissionRoleRow[],
  request: { callerId: string; tenantId: string | null; userId?: string },
): Promise<string[]> {
  const callerRoles = callerRows.map((r) => r.role);
  const { callerId, tenantId, userId } = request;
  if (!userId || userId === callerId || !callerMayEvaluateOthers(callerRoles)) {
    return callerRoles;
  }
  if (!tenantId) {
    throw new ForbiddenException('Tenant context required');
  }
  const evaluatorScope = scopeFromRoleRows(
    roleRowsAuthorizingCapabilities(callerRows, PERMISSION_ADMIN_ROLES),
  );
  const targetRows = await prisma.$queryRaw<PermissionRoleRow[]>`
    SELECT role, organization_id FROM user_roles
    WHERE user_id = ${userId}::uuid AND tenant_id = ${tenantId}::uuid
  `;
  if (
    targetRows.length === 0 ||
    targetRows.some(
      (row) => !scopeCoversOrganization(evaluatorScope, row.organization_id),
    )
  ) {
    throw new ForbiddenException(
      'Cannot inspect permissions outside your school scope',
    );
  }
  const targetOrganizations = new Set(
    targetRows.map((row) => row.organization_id ?? null),
  );
  if (!evaluatorScope.tenantWide && targetOrganizations.size !== 1) {
    throw new ForbiddenException(
      'Cannot inspect an ambiguous multi-school identity',
    );
  }
  return targetRows.map((r) => r.role);
}
