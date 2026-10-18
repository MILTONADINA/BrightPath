import { ForbiddenException } from '@nestjs/common';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

export function requireHodAuditScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (!scope) {
    throw new ForbiddenException('HOD audit organization scope is unavailable');
  }
  return scope;
}

export function departmentScopeWhere(scope: ActorOrganizationScope) {
  if (scope.tenantWide) return {};
  return {
    OR: [
      { organization_id: { in: scope.organizationIds } },
      { organization_id: null, school_id: { in: scope.organizationIds } },
    ],
  };
}

export function hodRoleScopeWhere(scope: ActorOrganizationScope) {
  if (scope.tenantWide) return {};
  return {
    OR: [
      { organization_id: { in: scope.organizationIds } },
      { organization_id: null },
    ],
  };
}

export function assertDepartmentInScope(
  scope: ActorOrganizationScope,
  department: { organization_id: string | null; school_id: string | null },
): string {
  const organizationId =
    department.organization_id ?? department.school_id ?? null;
  if (!organizationId) {
    throw new ForbiddenException(
      'Department organization scope is unavailable',
    );
  }
  assertScopeCoversOrganization(
    scope,
    organizationId,
    'that department school',
  );
  return organizationId;
}
