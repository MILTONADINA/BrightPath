import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { readListSnapshot, scopeDigest } from '../common/list-snapshot.helper';
import {
  assertOrganizationAccessibleToActor,
  resolveActorCapabilityOrganizationId,
} from '../common/organization-tenant-guard';

/**
 * INV-TENANCY-003 — the statement-student picker is labelled per-school and
 * must be filtered per-school.
 *
 * `GET /finance/students/list-for-statements` binds a `school_id` query
 * parameter — `FinanceStudentPaginationQueryDto` even documents it as "School
 * selected by the finance portal", and both portal call sites send
 * `profile.school_id` — and then DROPS it: the page helper filters
 * `{ tenant_id, deleted_at: null }` only. `students.organization_id` is NOT
 * NULL, so the filter is available. A school-A bursar's picker therefore listed
 * school-B students, and generating a statement for one e-mails another
 * school's family.
 *
 * The requested school is never trusted on its own: it must belong to the
 * caller's tenant AND be a school the caller actually holds authority in
 * (INV-TENANCY-002), otherwise the parameter would become the leak.
 */
export interface StatementStudentQuery {
  limit?: number;
  after?: string;
  requestedSchoolId?: string;
}

export async function resolveStatementStudentScope(
  prisma: PrismaService,
  actorUserId: string,
  requestedSchoolId?: string,
): Promise<{ tenantId: string; organizationId: string } | null> {
  const profile = await prisma.profiles.findUnique({
    where: { id: actorUserId },
    select: { tenant_id: true, organization_id: true },
  });
  if (!profile?.tenant_id) return null;
  const tenantId = profile.tenant_id;
  const ownSchool = profile.organization_id ?? null;

  const organizationId =
    requestedSchoolId ??
    ownSchool ??
    (await resolveActorCapabilityOrganizationId(prisma, tenantId, actorUserId, [
      'admin',
      'finance',
      'bursar',
    ]));
  try {
    await assertOrganizationAccessibleToActor(
      prisma,
      tenantId,
      actorUserId,
      organizationId,
      ['admin', 'finance', 'bursar'],
    );
  } catch (error) {
    // Do not reveal whether a guessed school exists in the tenant.
    if (error instanceof ForbiddenException) throw error;
    throw new ForbiddenException('That school is not available to this caller');
  }
  return { tenantId, organizationId };
}

/**
 * The org-scoped replacement for `listStatementStudentsPage`. Identical keyset
 * page, with the school the request actually asked for reaching the WHERE.
 */
export async function listStatementStudentsScoped(
  prisma: PrismaService,
  actorUserId: string,
  query: StatementStudentQuery = {},
) {
  const limit = query.limit ?? 100;
  const scope = await resolveStatementStudentScope(
    prisma,
    actorUserId,
    query.requestedSchoolId,
  );
  if (!scope) {
    return {
      data: [],
      meta: { total: 0, limit, hasMore: false, nextCursor: null },
    };
  }
  const safeLimit = Math.min(Math.max(1, Number(limit) || 100), 100); // justified: bounded pagination count, never money.
  const baseWhere: Prisma.studentsWhereInput = {
    tenant_id: scope.tenantId,
    deleted_at: null,
    organization_id: scope.organizationId,
  };
  const cursor = decodeCreatedAtCursor(query.after);
  // US-52.1 / FR-001 / FR-002: rows and cohort count share one snapshot.
  const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
    const [rows, count] = await Promise.all([
      tx.students.findMany({
        where: baseWhere,
        ...createdAtCursorArgs(cursor),
        select: {
          id: true,
          admission_number: true,
          first_name: true,
          last_name: true,
          created_at: true,
          profiles: {
            select: { full_name: true, email: true },
          },
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: safeLimit + 1,
      }),
      tx.students.count({ where: baseWhere }),
    ]);
    return { rows, count };
  });
  const page = toCursorPage(value.rows, safeLimit, value.count);
  return {
    data: page.data.map((row) => ({
      id: row.id,
      admission_number: row.admission_number,
      profiles: {
        full_name:
          row.profiles?.full_name ?? `${row.first_name} ${row.last_name}`,
        email: row.profiles?.email ?? '',
        // Keep the compatibility response key without reading the pending
        // profiles.school_id column: every row is already constrained to this
        // canonical, non-null students.organization_id scope.
        school_id: row.profiles ? scope.organizationId : null,
      },
    })),
    meta: {
      ...page.meta,
      cohort_total: value.count,
      page_count: page.data.length,
      completeness: 'SNAPSHOT' as const,
      as_of,
      scope_digest: scopeDigest({ where: baseWhere }),
    },
  };
}
