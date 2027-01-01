/**
 * Bounded keyset pagination (INV-TRUTH-006).
 *
 * `fetchAllRows` walks a cursor to exhaustion with no ceiling. That is the
 * right shape for a bounded, tenant-scoped list, and the wrong shape for a
 * platform-wide table whose size is a function of how long the platform has
 * been running: the default (unfiltered) platform audit-log read materialises
 * every row the tenant-independent `audit_logs` table has ever accumulated,
 * 100 at a time, into one browser array.
 *
 * INV-TRUTH-004 says a capped read must not be reported as complete.
 * INV-TRUTH-006 says the completeness fix must not become an unbounded
 * materialisation: the walk carries an explicit ceiling the request cannot
 * exceed, and exceeding it is reported as an ERROR, never silently truncated
 * back into the same wrong answer. The precedent is `MAILBOX_MAX_MESSAGES`
 * in `communication/mailbox-pages.ts` and `EXPORT_MAX_ROWS` on the backend.
 */

import { unwrapPage, type PageResponse } from './pagination';

/**
 * Thrown when a bounded walk would have to materialise more rows than the
 * caller's ceiling allows. Carries the ceiling so a page can tell the operator
 * what to narrow.
 */
export class RowCeilingExceededError extends Error {
  readonly resource: string;
  readonly ceiling: number;

  constructor(resource: string, ceiling: number) {
    super(
      `${resource} holds more than ${ceiling} matching rows. Narrow the range ` +
        `with a date or filter — loading the first ${ceiling} and calling that ` +
        `the whole set would be wrong.`,
    );
    this.name = 'RowCeilingExceededError';
    this.resource = resource;
    this.ceiling = ceiling;
  }
}

/** The most rows one school list walks before it says it is too long: 100 pages of 100. */
export const SCHOOL_LIST_MAX_ROWS = 10_000;

/** For a walk with its own page shape: refuses the next page instead of passing the ceiling. */
export function assertRowCeiling(
  resource: string,
  held: number,
  incoming: number,
  maxRows: number = SCHOOL_LIST_MAX_ROWS,
): void {
  if (held + incoming > maxRows) {
    throw new RowCeilingExceededError(resource, maxRows);
  }
}

/**
 * Every row the endpoint reports, or a thrown error. Never a silently capped
 * slice, and never an unbounded materialisation.
 */
export async function fetchBoundedRows<T>(
  resource: string,
  maxRows: number,
  fetchPage: (after?: string) => Promise<PageResponse<T[]>>,
): Promise<T[]> {
  const rows: T[] = [];
  const seenCursors = new Set<string>();
  let after: string | undefined;

  for (;;) {
    const current = unwrapPage(await fetchPage(after));
    const page = current.data;
    if (!Array.isArray(page)) {
      throw new Error(`${resource} returned a page that was not a list of rows`);
    }
    rows.push(...page);

    if (rows.length > maxRows) {
      throw new RowCeilingExceededError(resource, maxRows);
    }
    if (current.meta?.hasMore !== true) return rows;
    if (page.length === 0) {
      throw new Error(
        `${resource} claimed more rows but returned an empty page`,
      );
    }

    const next = current.meta.nextCursor;
    if (!next || next === after || seenCursors.has(next)) {
      throw new Error(`${resource} did not advance its cursor`);
    }
    seenCursors.add(next);
    after = next;
  }
}
