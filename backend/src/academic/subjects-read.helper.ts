import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SUBJECTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import type { ListSubjectsQueryDto } from './dto/list-subjects-query.dto';

export async function listSubjectsPage(
  prisma: PrismaService,
  tenantId: string | undefined,
  query: ListSubjectsQueryDto,
) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 50;
  if (!tenantId) {
    return {
      data: [],
      meta: { total: 0, page, limit, hasMore: false },
      categoryCounts: [],
    };
  }

  const term = query.search?.trim();
  const where: Prisma.subjectsWhereInput = {
    tenant_id: tenantId,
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
  const [data, total, grouped] = await Promise.all([
    prisma.subjects.findMany({
      where,
      omit: SUBJECTS_UNAPPLIED_OMIT,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.subjects.count({ where }),
    prisma.subjects.groupBy({
      by: ['category'],
      where: {
        tenant_id: tenantId,
        ...(query.isActive === undefined ? {} : { is_active: query.isActive }),
      },
      _count: { _all: true },
      orderBy: { category: 'asc' },
    }),
  ]);

  return {
    data,
    meta: { total, page, limit, hasMore: page * limit < total },
    categoryCounts: grouped.map((row) => ({
      category: row.category ?? 'uncategorized',
      count: row._count._all,
    })),
  };
}
