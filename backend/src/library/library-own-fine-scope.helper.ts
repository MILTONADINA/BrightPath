import { PrismaService } from '../prisma/prisma.service';

const PAGE = 100;
/** A caller has a handful of borrower rows; far beyond this is corrupt data. */
export const OWN_BORROWER_ROW_CEILING = 2_000;

type OwnRow = { id: string; organization_id: string };
type IdPage = (cursor: string | undefined, take: number) => Promise<OwnRow[]>;

/**
 * Every id from a keyset-paged lookup. Reaching the ceiling throws instead of
 * returning a prefix: a silently truncated list would hide the caller's own
 * fines from them.
 */
async function collectOwnRows(page: IdPage): Promise<OwnRow[]> {
  const all: OwnRow[] = [];
  let cursor: string | undefined;
  for (;;) {
    const rows = await page(cursor, PAGE);
    all.push(...rows);
    if (rows.length < PAGE) return all;
    if (all.length >= OWN_BORROWER_ROW_CEILING) {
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
    collectOwnRows((cursor, take) =>
      prisma.students.findMany({
        where: {
          profile_id: actor.userId,
          tenant_id: actor.tenantId,
          deleted_at: null,
        },
        select: { id: true, organization_id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    ),
    collectOwnRows((cursor, take) =>
      prisma.staff.findMany({
        where: {
          user_id: actor.userId,
          tenant_id: actor.tenantId,
          deleted_at: null,
        },
        select: { id: true, organization_id: true },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    ),
  ]);
  const ids = (rows: OwnRow[]) => rows.map((row) => row.id);
  return {
    // The fine's school must be a school in which the caller is itself a
    // borrower: the school is derived from the caller's own records, never
    // from the request.
    organization_id: {
      in: [...new Set([...students, ...staff].map((r) => r.organization_id))],
    },
    OR: [
      { borrower_type: 'student', borrower_id: { in: ids(students) } },
      { borrower_type: 'staff', borrower_id: { in: ids(staff) } },
    ],
  };
}
