import { PrismaService } from '../prisma/prisma.service';

/**
 * Where-fragment that confines a fine lookup to fines whose borrower is one of
 * the caller's OWN live borrower records in this tenant. A fine that belongs to
 * anyone else is therefore never loaded at all, rather than loaded and then
 * rejected after the fact. Empty `in` lists match nothing (fail closed).
 */
export async function ownBorrowerFineWhere(
  prisma: PrismaService,
  actor: { tenantId: string; userId: string },
) {
  const [students, staff] = await Promise.all([
    prisma.students.findMany({
      where: {
        profile_id: actor.userId,
        tenant_id: actor.tenantId,
        deleted_at: null,
      },
      select: { id: true },
      take: 100,
    }),
    prisma.staff.findMany({
      where: {
        user_id: actor.userId,
        tenant_id: actor.tenantId,
        deleted_at: null,
      },
      select: { id: true },
      take: 100,
    }),
  ]);
  return {
    OR: [
      {
        borrower_type: 'student',
        borrower_id: { in: students.map((row) => row.id) },
      },
      {
        borrower_type: 'staff',
        borrower_id: { in: staff.map((row) => row.id) },
      },
    ],
  };
}
