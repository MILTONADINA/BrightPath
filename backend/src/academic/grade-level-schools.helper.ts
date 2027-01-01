import type { PrismaService } from '../prisma/prisma.service';

/** The held schools by name: one LIVE_KEYSET (school id) page. */
export async function gradeLevelSchoolPage(
  prisma: PrismaService,
  tenantId: string,
  heldSchools: string[],
  limit = 100,
  after?: string,
) {
  const rows = await prisma.organizations.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: heldSchools, ...(after ? { gt: after } : {}) },
    },
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    },
    pagination: 'LIVE_KEYSET' as const,
  };
}
