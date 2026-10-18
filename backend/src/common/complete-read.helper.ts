import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';

/**
 * INV-TRUTH-004 / INV-TRUTH-006 — read a set COMPLETELY, or fail loudly.
 *
 * A `take: N` on a list whose caller then sums, counts or diffs the result is
 * a false completeness claim: the caller cannot tell a 100-row tenant from a
 * 4,000-row tenant, and every derived figure silently describes page one. The
 * bare-array response shape these endpoints ship has nowhere to put
 * `meta.hasMore`, so the only honest options are (a) aggregate in the database
 * or (b) return the WHOLE set.
 *
 * This is (b), with the ceiling INV-TRUTH-006 requires: a keyset walk that
 * follows the cursor to exhaustion and throws when the set is bigger than the
 * endpoint can answer completely. Replacing a wrong number with an outage is
 * not an improvement, so the ceiling is explicit, per-subject, and the breach
 * is an ERROR — never a silent truncation back to page one.
 *
 * Keyset (cursor + skip 1), not offset: `skip` re-scans and drifts when rows
 * are inserted mid-walk. Every caller therefore orders by a UNIQUE tail (`id`)
 * so the cursor is total.
 */
export interface CompleteReadBudget {
  /** Rows per round trip. */
  pageSize: number;
  /** Largest set this endpoint will materialise; over it, throw. */
  ceiling: number;
}

/**
 * Walk `fetchPage` to exhaustion.
 *
 * @param subject human name of the set, used in the ceiling error.
 * @param fetchPage `(take, cursorId)` — MUST order by a unique tail and apply
 *        `cursor: { id: cursorId }, skip: 1` when `cursorId` is non-null.
 */
export async function readCompleteSet<T extends { id: string }>(
  subject: string,
  fetchPage: (take: number, cursorId: string | null) => Promise<T[]>,
  budget: CompleteReadBudget,
): Promise<T[]> {
  const rows: T[] = [];
  let cursorId: string | null = null;

  for (;;) {
    const page = await fetchPage(budget.pageSize, cursorId);
    rows.push(...page);
    if (rows.length > budget.ceiling) {
      throw new DomainException(
        ErrorCode.INTERNAL_ERROR,
        `Cannot answer this request completely: ${subject} exceeds the ` +
          `${budget.ceiling}-row ceiling for a complete read. Narrow the ` +
          `request (filter it) — a truncated answer would be reported as a total.`,
        { subject, ceiling: budget.ceiling, materialised: rows.length },
      );
    }
    // A short page is the end of the set. A full page may or may not be, so
    // the walk continues — a full LAST page costs one extra empty round trip
    // rather than a silent truncation.
    if (page.length < budget.pageSize) return rows;
    cursorId = page[page.length - 1].id;
  }
}
