import { pageOf } from '../attendance/attendance-page.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { findCurrentDietLimitGuardian } from './boarding-diet-limit-authority.helper';

/** The page is at most this long: each learner's link is then checked. */
export const DIET_LEARNER_PAGE_MAX = 25;

/**
 * The learners a guardian may declare for: those the diet-limit routes would
 * accept, and no other. A row the link rule refuses is left out of its page.
 */
export async function dietLimitLearnersPage(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  query: { limit?: number; after?: string },
  organizationId?: string,
) {
  const limit = Math.min(
    query.limit ?? DIET_LEARNER_PAGE_MAX,
    DIET_LEARNER_PAGE_MAX,
  );
  const rows = await prisma.students.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      ...(organizationId ? { organization_id: organizationId } : {}),
      student_guardians: {
        some: {
          tenant_id: tenantId,
          guardians: { tenant_id: tenantId, user_id: userId },
        },
      },
    },
    orderBy: { id: 'asc' },
    ...(query.after ? { cursor: { id: query.after }, skip: 1 } : {}),
    take: limit + 1,
    select: { id: true, first_name: true, last_name: true },
  });
  const page = pageOf(rows, limit, (row) => row.id);
  const allowed = await Promise.all(
    page.data.map((row) =>
      findCurrentDietLimitGuardian(prisma, tenantId, userId, row.id),
    ),
  );
  return {
    ...page,
    data: page.data
      .filter((_row, index) => allowed[index] !== null)
      .map((row) => ({
        id: row.id,
        name: [row.first_name, row.last_name].filter(Boolean).join(' '),
      })),
  };
}
