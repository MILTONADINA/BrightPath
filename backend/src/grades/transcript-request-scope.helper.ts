import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import { LEARNER_ROLES } from '../auth/role-sets';
import {
  resolveActorRoleRows,
  scopeFromRoleRows,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';

/**
 * ADR-006 school predicate for transcript requests. The caller's staff role rows
 * decide the schools; a tenant-wide row drops the school predicate, otherwise the
 * request must belong to one of the caller's schools. Callers spread this into a
 * `findFirst` so a sibling school's request is the same "not found" as a missing one.
 * Fails closed: no staff role is a 403, and no covered school matches nothing.
 */
export async function transcriptRequestSchoolWhere(
  prisma: UserRoleScopeReader,
  tenantId: string,
  userId: string,
): Promise<Prisma.transcript_requestsWhereInput> {
  const schools = await transcriptActorSchoolIds(prisma, tenantId, userId);
  if (schools === null) return { tenant_id: tenantId };
  return { tenant_id: tenantId, organization_id: { in: schools } };
}

/**
 * The schools the caller's staff role rows cover; `null` for a tenant-wide row. Fails
 * closed: no staff role is a 403, and an empty list matches nothing.
 */
export async function transcriptActorSchoolIds(
  prisma: UserRoleScopeReader,
  tenantId: string,
  userId: string,
): Promise<string[] | null> {
  const staffRows = (
    await resolveActorRoleRows(prisma, tenantId, userId)
  ).filter(
    (row) =>
      !LEARNER_ROLES.has(normalizeRole(row.role) ?? row.role.toLowerCase()),
  );
  if (!staffRows.length) {
    throw new ForbiddenException(
      'No staff role authorizes this school-scoped transcript request',
    );
  }
  const scope = scopeFromRoleRows(staffRows);
  return scope.tenantWide ? null : scope.organizationIds;
}
