import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Fail closed unless RolesGuard supplied an effective medical-role scope. */
export function requireMedicalScope(
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (
    !tenantId ||
    !scope ||
    (!scope.tenantWide && scope.organizationIds.length === 0)
  ) {
    throw new ForbiddenException('Medical-record school scope is required');
  }
  return scope;
}

export function medicalStudentOrganizationWhere(
  scope: ActorOrganizationScope,
): Prisma.studentsWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

/** Scope a medical-record query through its mandatory student relation. */
export function medicalRecordScopeWhere(
  tenantId: string,
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.student_medical_recordsWhereInput {
  const scope = requireMedicalScope(tenantId, scopeValue);
  return {
    tenant_id: tenantId,
    // The relation is singular, so Prisma cannot attach a nested `where` to
    // its select. Prove the joined student belongs to this tenant at the same
    // parent read boundary (and add the school scope when required).
    students: {
      tenant_id: tenantId,
      ...medicalStudentOrganizationWhere(scope),
    },
  };
}

/** Organization predicate for the locked student row in the create transaction. */
export function medicalStudentOrganizationSql(
  scope: ActorOrganizationScope,
): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND s.organization_id IN (${Prisma.join(
    scope.organizationIds,
  )})`;
}
