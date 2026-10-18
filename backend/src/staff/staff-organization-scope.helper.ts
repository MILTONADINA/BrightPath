import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { Prisma } from '@prisma/client';

/** Fail closed when a controller somehow runs without RolesGuard scope. */
export const NO_STAFF_ORGANIZATION_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

/**
 * Add tenant proofs for the identity relations projected by staff reads.
 * Prisma's service_role bypasses RLS and the legacy `profile_id` FK is not a
 * composite tenant key, so a staff row's tenant predicate alone is not enough
 * to make `users`/`profiles` safe.  Preserve any organization-scope AND terms
 * supplied by the caller while adding the relation guard.
 */
export function staffTenantRelationWhere(
  tenantId: string,
  organizationWhere: Record<string, unknown> = {},
): Prisma.staffWhereInput {
  const existingAnd = organizationWhere.AND;
  const andTerms: Prisma.staffWhereInput[] = Array.isArray(existingAnd)
    ? existingAnd.map((term) => term as Prisma.staffWhereInput)
    : existingAnd
      ? [existingAnd]
      : [];
  return {
    ...organizationWhere,
    users: { is: { tenant_id: tenantId } },
    AND: [
      ...andTerms,
      {
        OR: [
          { profile_id: null },
          { profiles: { is: { tenant_id: tenantId } } },
        ],
      },
    ],
  };
}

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
  // staff.organization_id is REQUIRED: no NULL branch. The scope goes under
  // AND so it composes with (never overwrites) a requested `organization_id`.
  const scoped = requiredOrganizationRecordScopeWhere(scope);
  return {
    ...(requestedOrganizationId
      ? { organization_id: requestedOrganizationId }
      : {}),
    ...(Object.keys(scoped).length > 0 ? { AND: [scoped] } : {}),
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
