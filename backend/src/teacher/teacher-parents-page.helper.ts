import type { PrismaService } from '../prisma/prisma.service';
import { TEACHER_PARENTS_MAX_PAGE } from './dto/teacher-parents-page-query.dto';

export interface ParentsPageRequest {
  limit?: number;
  after?: string;
}

/**
 * Round 1b AE-03: one bounded page of the guardians linked to a student set,
 * keyset-paged on the guardian id (unique, so the order is total and stable
 * between requests). The page is cut IN THE QUERY, never by slicing a full
 * read. Same row shape as the complete read.
 */
export async function guardianPage(
  prisma: PrismaService,
  studentIds: string[],
  tenantId: string,
  page: ParentsPageRequest,
) {
  if (!studentIds.length) return [];
  const take = Math.min(
    Math.max(page.limit ?? TEACHER_PARENTS_MAX_PAGE, 1),
    TEACHER_PARENTS_MAX_PAGE,
  );
  const guardians = await prisma.guardians.findMany({
    where: {
      tenant_id: tenantId,
      ...(page.after ? { id: { gt: page.after } } : {}),
      student_guardians: {
        some: { student_id: { in: studentIds }, tenant_id: tenantId },
      },
    },
    orderBy: { id: 'asc' },
    take,
    select: {
      id: true,
      user_id: true,
      first_name: true,
      last_name: true,
      email: true,
      phone_primary: true,
    },
  });
  return guardians.map((g) => ({
    id: g.id,
    user_id: g.user_id,
    full_name: `${g.first_name} ${g.last_name}`,
    email: g.email,
    phone: g.phone_primary,
  }));
}
