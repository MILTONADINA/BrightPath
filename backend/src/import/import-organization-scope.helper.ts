import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Fail closed when a caller bypasses the route guard's organization context. */
export function requireImportOrganizationScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (!scope) {
    throw new ForbiddenException('Import organization scope is required');
  }
  return scope;
}

/**
 * Import probes return entity ids and update instructions, so NULL-owned rows
 * are not school-visible content. Only an explicit tenant-wide role row may
 * omit the organization predicate.
 */
export function importOrganizationRecordWhere(scope: ActorOrganizationScope): {
  organization_id?: { in: string[] };
} {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/**
 * A guardian has no organization column. Reuse is authorized through live
 * linked students, and every linked school must be covered because an
 * `update` result is mutation authority over the shared guardian row.
 */
export function importGuardianScopeWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.guardiansWhereInput {
  if (scope.tenantWide) return {};

  return {
    AND: [
      {
        student_guardians: {
          some: {
            tenant_id: tenantId,
            students: {
              tenant_id: tenantId,
              organization_id: { in: scope.organizationIds },
              deleted_at: null,
            },
          },
        },
      },
      {
        student_guardians: {
          none: {
            OR: [
              { tenant_id: { not: tenantId } },
              { students: { tenant_id: { not: tenantId } } },
              {
                students: {
                  organization_id: { notIn: scope.organizationIds },
                },
              },
            ],
          },
        },
      },
    ],
  };
}
