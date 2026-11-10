import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SUBJECTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { ListSubjectsQueryDto } from './dto/list-subjects-query.dto';

/**
 * FR-001 / US-24.2: a school-scoped caller reads only subjects of the schools
 * its own role rows cover. A tenant-wide caller reads the tenant. A missing or
 * empty scope matches no school (`in: []`), never every school in the tenant.
 */
export function subjectSchoolScopeWhere(
  scope: ActorOrganizationScope | undefined,
): Prisma.subjectsWhereInput {
  if (scope?.tenantWide) return {};
  return { organization_id: { in: scope?.organizationIds ?? [] } };
}

/**
 * By-id subject read (INV-TENANCY-013, FR-001, FR-013). A tenant-less caller
 * matches nothing, a quarantined subject is not a school read, and a subject
 * outside the caller's tenant or school scope is indistinguishable from a
 * missing one: the caller maps null to a uniform 404.
 */
export async function findSubjectById(
  prisma: PrismaService,
  tenantId: string | undefined,
  id: string,
  scope: ActorOrganizationScope | undefined,
) {
  if (!tenantId) return null;
  return prisma.subjects.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      needs_school_assignment: false,
      ...subjectSchoolScopeWhere(scope),
    },
    omit: SUBJECTS_UNAPPLIED_OMIT,
  });
}

export async function listSubjectsPage(
  prisma: PrismaService,
  tenantId: string | undefined,
  query: ListSubjectsQueryDto,
  scope?: ActorOrganizationScope,
) {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  if (!tenantId) {
    return {
      data: [],
      meta: { total: 0, limit, hasMore: false, nextCursor: null },
      categoryCounts: [],
    };
  }

  const term = query.search?.trim();
  const schoolScope = subjectSchoolScopeWhere(scope);
  const where: Prisma.subjectsWhereInput = {
    tenant_id: tenantId,
    ...schoolScope,
    // FR-013: quarantined subjects (no school) are excluded from school reads.
    needs_school_assignment: false,
    ...(query.isActive === undefined ? {} : { is_active: query.isActive }),
    ...(query.category ? { category: query.category } : {}),
    ...(term
      ? {
          OR: [
            { name: { contains: term, mode: 'insensitive' as const } },
            { code: { contains: term, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };
  const [rows, total, grouped] = await Promise.all([
    prisma.subjects.findMany({
      where: {
        ...where,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      omit: SUBJECTS_UNAPPLIED_OMIT,
      orderBy: { id: 'asc' },
      take: limit + 1,
    }),
    prisma.subjects.count({ where }),
    prisma.subjects.groupBy({
      by: ['category'],
      where: {
        tenant_id: tenantId,
        ...schoolScope,
        needs_school_assignment: false,
        ...(query.isActive === undefined ? {} : { is_active: query.isActive }),
      },
      _count: { _all: true },
      orderBy: { category: 'asc' },
    }),
  ]);

  return {
    ...toIdCursorPage(rows, limit, total),
    categoryCounts: grouped.map((row) => ({
      category: row.category ?? 'uncategorized',
      count: row._count._all,
    })),
  };
}
