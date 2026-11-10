import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import {
  cohortListMeta,
  readListSnapshot,
} from '../common/list-snapshot.helper';
import { CLASSES_READ_ROLES } from './classes-policy.roles';

export interface ClassSectionsPageQuery {
  page?: number;
  limit?: number;
  after?: string;
}

const SECTION_SELECT = {
  id: true,
  name: true,
  class_id: true,
  grade_level_id: true,
  academic_year_id: true,
  created_at: true,
  classes: { select: { name: true } },
} satisfies Prisma.class_sectionsSelect;

/** Tenant-scoped section selector with offset pages and a keyset aggregate path. */
export async function listClassSectionsPage(
  prisma: PrismaService,
  userId: string,
  query: ClassSectionsPageQuery = {},
) {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) throw new ForbiddenException('Tenant not found');
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    profile.tenant_id,
    userId,
    CLASSES_READ_ROLES,
  );

  const limit = Math.min(Math.max(1, query.limit ?? 100), 100);
  const where: Prisma.class_sectionsWhereInput = {
    tenant_id: profile.tenant_id,
    is_active: true,
    ...(scope.tenantWide
      ? {}
      : {
          classes: {
            is: { organization_id: { in: scope.organizationIds } },
          },
        }),
  };
  const orderBy: Prisma.class_sectionsOrderByWithRelationInput[] = [
    { created_at: 'desc' },
    { id: 'desc' },
  ];

  if (query.page !== undefined) {
    const page = query.page;
    // FR-001/FR-002: scope is in `where` before skip/take/count; rows and the
    // cohort count come from one snapshot.
    const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
      const [rows, count] = await Promise.all([
        tx.class_sections.findMany({
          where,
          select: SECTION_SELECT,
          orderBy,
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.class_sections.count({ where }),
      ]);
      return { rows, count };
    });
    return {
      data: value.rows,
      meta: cohortListMeta({
        page,
        limit,
        cohortTotal: value.count,
        pageCount: value.rows.length,
        asOf: as_of,
        scope: {
          tenant_id: profile.tenant_id,
          scope: scope.tenantWide
            ? 'TENANT'
            : [...scope.organizationIds].sort(),
        },
      }),
    };
  }

  const cursor = decodeCreatedAtCursor(query.after);
  const [rows, total] = await Promise.all([
    prisma.class_sections.findMany({
      where,
      select: SECTION_SELECT,
      orderBy,
      ...createdAtCursorArgs(cursor),
      take: limit + 1,
    }),
    prisma.class_sections.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
