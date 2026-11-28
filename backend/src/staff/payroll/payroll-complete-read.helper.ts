import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * INV-TRUTH-004 / INV-TRUTH-006 for payroll: a run's rows feed digests, totals
 * and approvals, so a page is never authoritative. Every read walks a keyset
 * cursor to exhaustion and throws (never truncates) past the ceiling.
 *
 * Callers MUST order by a unique tail (the primary-key columns left free by
 * their `where`) so the cursor is total.
 */
export const PAYROLL_PAGE_SIZE = 500;
export const PAYROLL_READ_CEILING = 100_000;

/** Prisma cursor/skip args for the next page; empty for the first page. */
export function payrollCursorArgs(cursor: unknown): {
  cursor?: any;
  skip?: number;
} {
  return cursor === null ? {} : { cursor, skip: 1 };
}

/**
 * Cursor extractor for a compound primary key: Prisma names the compound
 * selector by joining the column names with `_`.
 */
export function payrollPkCursor(
  columns: readonly string[],
): (row: Record<string, unknown>) => Record<string, unknown> {
  const name = columns.join('_');
  return (row) => ({
    [name]: Object.fromEntries(columns.map((c) => [c, row[c]])),
  });
}

/** Cursor extractor for a single `id` primary key. */
export const payrollIdCursor = (row: { id: unknown }): { id: unknown } => ({
  id: row.id,
});

export async function readAllPayrollRows<T>(
  subject: string,
  fetchPage: (take: number, cursor: unknown) => Promise<T[]>,
  cursorOf: (row: T) => unknown,
  budget: { pageSize: number; ceiling: number } = {
    pageSize: PAYROLL_PAGE_SIZE,
    ceiling: PAYROLL_READ_CEILING,
  },
): Promise<T[]> {
  const rows: T[] = [];
  let cursor: unknown = null;
  for (;;) {
    const page = await fetchPage(budget.pageSize, cursor);
    rows.push(...page);
    if (rows.length > budget.ceiling) {
      throw new DomainException(
        ErrorCode.INTERNAL_ERROR,
        `Cannot read ${subject} completely: over the ${budget.ceiling}-row ceiling.`,
        { subject, ceiling: budget.ceiling, materialised: rows.length },
      );
    }
    if (page.length < budget.pageSize) return rows;
    cursor = cursorOf(page[page.length - 1]);
  }
}
