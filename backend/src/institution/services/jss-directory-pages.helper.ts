import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  organizationRecordScopeWhere,
} from '../../common/organization-scope.helper';

type DirectoryClient = Pick<
  PrismaService,
  'student_clubs' | 'profiles' | '$queryRaw' | '$transaction'
>;

function pageEnvelope<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
) {
  return {
    success: true as const,
    data,
    meta: { total, page, limit, hasMore: page * limit < total },
  };
}

export async function listJssClubsPage(
  prisma: DirectoryClient,
  tenantId: string,
  category: string | undefined,
  page: number,
  limit: number,
  scope: ActorOrganizationScope,
  search?: string,
) {
  const organizationWhere = organizationRecordScopeWhere(scope);
  const where: Prisma.student_clubsWhereInput = {
    tenant_id: tenantId,
    ...organizationWhere,
  };
  if (category && category !== 'All') where.category = category;
  if (search?.trim()) {
    const term = search.trim();
    where.OR = [
      { name: { contains: term, mode: 'insensitive' } },
      { description: { contains: term, mode: 'insensitive' } },
    ];
  }
  const [clubs, total, categoryCounts] = await prisma.$transaction(async (tx) =>
    Promise.all([
      tx.student_clubs.findMany({
        where,
        include: {
          staff: {
            select: {
              id: true,
              staff_number: true,
              designation: true,
              deleted_at: true,
              profiles: { select: { full_name: true } },
            },
          },
          _count: { select: { club_memberships: true } },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      tx.student_clubs.count({ where }),
      tx.student_clubs.groupBy({
        by: ['category'],
        where: { tenant_id: tenantId, ...organizationWhere },
        _count: { _all: true },
      }),
    ]),
  );
  const envelope = pageEnvelope(
    clubs.map((club) => ({
      ...club,
      staff: club.staff?.deleted_at ? null : club.staff,
    })),
    total,
    page,
    limit,
  );
  return {
    ...envelope,
    meta: {
      ...envelope.meta,
      summary: {
        total: categoryCounts.reduce((sum, row) => sum + row._count._all, 0),
        byCategory: categoryCounts.reduce<Record<string, number>>(
          (counts, row) => {
            counts[row.category ?? 'Uncategorized'] = row._count._all;
            return counts;
          },
          {},
        ),
      },
    },
  };
}

export interface SubjectPathwayRow {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  name: string;
  description: string | null;
  required_subjects: string[] | null;
  elective_groups: unknown;
  min_subjects: number | null;
  max_subjects: number | null;
  grade_levels: number[] | null;
  is_active: boolean | null;
  created_at: Date;
}

export async function listSubjectPathwaysPage(
  prisma: DirectoryClient,
  tenantId: string,
  page: number,
  limit: number,
  scope: ActorOrganizationScope,
) {
  const offset = (page - 1) * limit;
  const organizationSql = scope.tenantWide
    ? Prisma.empty
    : scope.organizationIds.length
      ? Prisma.sql`AND (organization_id IS NULL OR organization_id IN (${Prisma.join(
          scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
        )}))`
      : Prisma.sql`AND organization_id IS NULL`;
  const [rows, counts] = await prisma.$transaction(async (tx) =>
    Promise.all([
      tx.$queryRaw<SubjectPathwayRow[]>`
        SELECT id, tenant_id, organization_id, pathway_name AS name,
               description, compulsory_subjects AS required_subjects,
               elective_groups, min_subjects, max_subjects, grade_levels,
               is_active, created_at
        FROM subject_pathways
        WHERE tenant_id = ${tenantId}::uuid
          ${organizationSql}
        ORDER BY pathway_name ASC, id ASC
        LIMIT ${limit} OFFSET ${offset}
      `,
      tx.$queryRaw<Array<{ total: bigint }>>`
        SELECT COUNT(*)::bigint AS total
        FROM subject_pathways
        WHERE tenant_id = ${tenantId}::uuid
          ${organizationSql}
      `,
    ]),
  );
  const total = Number(counts[0]?.total ?? 0);
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error('Subject pathway count exceeds the safe response range');
  }
  return pageEnvelope(rows, total, page, limit);
}
