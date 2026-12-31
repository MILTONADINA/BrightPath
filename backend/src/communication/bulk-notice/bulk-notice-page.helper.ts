import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

export const DEFAULT_PAGE = 20;

export function pageOf<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  return {
    items,
    next_cursor: rows.length > limit ? items[items.length - 1].id : null,
  };
}

/**
 * API-PAGE-AC-002: a cursor is read under the list's own tenant and school
 * scope, so a foreign id is refused exactly as an unknown one. Paging is by
 * key, so a row that leaves the list between pages drops no other row.
 */
function invalid(): DomainException {
  return new DomainException(
    ErrorCode.PAGE_CURSOR_INVALID,
    'This page cursor is not valid for this query. Run the query again.',
  );
}

export async function afterClass(
  db: Pick<Prisma.TransactionClient, 'classes'>,
  scope: Prisma.classesWhereInput,
  cursor: string | undefined,
): Promise<Prisma.classesWhereInput> {
  if (!cursor) return {};
  const at = await db.classes.findFirst({
    where: { ...scope, AND: [{ id: cursor }] },
    select: { id: true },
  });
  if (!at) throw invalid();
  return { id: { gt: at.id } };
}

/** The keyset of `created_at desc, id desc`. */
export async function afterNotice(
  db: Pick<Prisma.TransactionClient, 'bulk_notices'>,
  scope: Prisma.bulk_noticesWhereInput,
  cursor: string | undefined,
): Promise<Prisma.bulk_noticesWhereInput> {
  if (!cursor) return {};
  const at = await db.bulk_notices.findFirst({
    where: { ...scope, AND: [{ id: cursor }] },
    select: { id: true, created_at: true },
  });
  if (!at) throw invalid();
  return {
    OR: [
      { created_at: { lt: at.created_at } },
      { created_at: at.created_at, id: { lt: at.id } },
    ],
  };
}
