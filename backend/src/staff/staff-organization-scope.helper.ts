import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
  organizationRecordScopeWhere,
} from '../common/organization-scope.helper';

/** Fail closed when a controller somehow runs without RolesGuard scope. */
export const NO_STAFF_ORGANIZATION_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

/** Pair staff rows to the organization rows that authorized this route. */
export function staffOrganizationScopeWhere(
  scope: ActorOrganizationScope,
  requestedOrganizationId?: string,
): Record<string, unknown> {
  if (requestedOrganizationId) {
    assertScopeCoversOrganization(
      scope,
      requestedOrganizationId,
      'the requested staff school',
    );
  }
  return {
    ...(requestedOrganizationId
      ? { organization_id: requestedOrganizationId }
      : {}),
    ...organizationRecordScopeWhere(scope),
  };
}

/** HOD assignments inherit their organization from their department. */
export function hodDepartmentScopeWhere(
  scope: ActorOrganizationScope,
): Record<string, unknown> {
  if (scope.tenantWide) return {};
  return {
    departments: {
      OR: [
        { organization_id: { in: scope.organizationIds } },
        { organization_id: null },
      ],
    },
  };
}
