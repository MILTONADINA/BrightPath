import { PrismaService } from '../prisma/prisma.service';

const PAGE = 100;
/** A caller has a handful of borrower rows; far beyond this is corrupt data. */
export const OWN_BORROWER_ROW_CEILING = 2_000;

type IdPage = (
  cursor: string | undefined,
  take: number,
) => Promise<{ id: string }[]>;

/**
 * Every id from a keyset-paged lookup. Reaching the ceiling throws instead of
 * returning a prefix: a silently truncated list would hide the caller's own
 * fines from them.
 */
async function collectOwnIds(page: IdPage): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | undefined;
  for (;;) {
    const rows = await page(cursor, PAGE);
    ids.push(...rows.map((row) => row.id));
    if (rows.length < PAGE) return ids;
    if (ids.length >= OWN_BORROWER_ROW_CEILING) {
      throw new Error('Too many borrower records for one account');
    }
    cursor = rows[rows.length - 1].id;
  }
}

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
    collectOwnIds((cursor, take) =>
      prisma.students.findMany({
        where: {
          profile_id: actor.userId,
          tenant_id: actor.tenantId,
          deleted_at: null,
        },
        select: { id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    ),
    collectOwnIds((cursor, take) =>
      prisma.staff.findMany({
        where: {
          user_id: actor.userId,
          tenant_id: actor.tenantId,
          deleted_at: null,
        },
        select: { id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    ),
  ]);
  return {
    OR: [
      { borrower_type: 'student', borrower_id: { in: students } },
      { borrower_type: 'staff', borrower_id: { in: staff } },
    ],
  };
}
