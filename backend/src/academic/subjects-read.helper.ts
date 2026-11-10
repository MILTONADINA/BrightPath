import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SUBJECTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import {
  cohortListMeta,
  readListSnapshot,
} from '../common/list-snapshot.helper';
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
  // US-52.1 / FR-001 / FR-002: page rows, cohort count and category counts are
  // read in one snapshot under the same tenant predicate.
  const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
    const [data, total, grouped] = await Promise.all([
      tx.subjects.findMany({
        where,
        omit: SUBJECTS_UNAPPLIED_OMIT,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      tx.subjects.count({ where }),
      tx.subjects.groupBy({
        by: ['category'],
        where: {
          tenant_id: tenantId,
          ...(query.isActive === undefined
            ? {}
            : { is_active: query.isActive }),
        },
        _count: { _all: true },
        orderBy: { category: 'asc' },
      }),
    ]);
    return { data, total, grouped };
  });
  const { data, total, grouped } = value;

  return {
    data,
    meta: cohortListMeta({
      page,
      limit,
      cohortTotal: total,
      pageCount: data.length,
      asOf: as_of,
      scope: { where },
    }),
    categoryCounts: grouped.map((row) => ({
      category: row.category ?? 'uncategorized',
      count: row._count._all,
    })),
  };
}
