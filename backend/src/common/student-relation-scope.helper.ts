import type { Prisma } from '@prisma/client';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from './organization-scope.helper';

/**
 * INV-TENANCY-013 — lists and aggregates over rows that belong to a student
 * (enrolments, counseling sessions) carry the caller's school through the
 * student relation. The scope is the server-derived `organizationScope` of the
 * rows that authorized the route; a tenant-wide figure is only ever produced
 * for a tenant-wide principal, and a missing scope matches nothing.
 */
export function studentRelationScope(
  tenantId: string,
  scope: ActorOrganizationScope,
): { students: { is: Prisma.studentsWhereInput } } {
  return {
    students: {
      is: {
        tenant_id: tenantId,
        // A soft-deleted student's enrolments / sessions are not listed.
        deleted_at: null,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    },
  };
}

/**
 * The same relation filter for a read whose route already derived the school
 * predicate with `studentReadScopeWhere` (a learner-only reader, authorized by
 * the guardian / self relationship, carries `{}`). `readScope` has no default.
 */
export function studentReadRelation(
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
): { students: { is: Prisma.studentsWhereInput } } {
  return {
    students: { is: { tenant_id: tenantId, deleted_at: null, ...readScope } },
  };
}
