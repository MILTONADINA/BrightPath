import {
  assertMaterializationWithinLimit,
  EDGE_MATERIALIZATION_MAX_ROWS,
} from "../_shared/materialization-limit.ts";

export const REMINDER_INVOICE_PAGE_SIZE = 100;

interface ReminderInvoicePage<T> {
  data: T[] | null;
  error?: { message?: string } | null;
}

type PageFetcher<T> = (
  from: number,
  to: number,
) =>
  | ReminderInvoicePage<T>
  | PromiseLike<ReminderInvoicePage<T>>;

/**
 * Fetch every invoice candidate before applying the derived outstanding filter.
 *
 * PostgREST caps responses at `max_rows = 1000`, and non-owing invoices whose
 * lifecycle status is stale can share the same due-date window. A single query
 * followed by client-side filtering therefore lets those rows consume the cap
 * and hide a real debtor. Keep each page within BrightPath's 100-row list cap,
 * aggregate all pages, and surface every resolved `{ error }`.
 *
 * INV-TRUTH-006: the page size bounds the DATABASE page, not the accumulated
 * result. Schools bill an entire cohort on one `due_date`, so the total scales
 * with tenant size, and every row drags a five-level student/profile embed into
 * the isolate with it. Without the ceiling below the only two outcomes were a
 * complete array or the function dying mid-run — and for a reminder cron that
 * means every tenant queued after the crash is silently skipped. The ceiling is
 * a module constant shared with every other edge pager
 * (`_shared/materialization-limit.ts`) and is NOT reachable from a caller
 * (`due_date` is derived from the rule plus the tenant timezone); the `limit`
 * parameter exists so tests can exercise the enforcement branch.
 */
export async function fetchAllReminderInvoiceCandidates<T>(
  fetchPage: PageFetcher<T>,
  context = "Fee-reminder invoice scan",
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;

  for (;;) {
    const { data, error } = await fetchPage(
      from,
      from + REMINDER_INVOICE_PAGE_SIZE - 1,
    );
    if (error) {
      throw new Error(
        `Failed to fetch invoices: ${error.message ?? String(error)}`,
      );
    }

    const page = data ?? [];
    // Fail closed BEFORE the page enters memory, never after.
    assertMaterializationWithinLimit(rows.length, page.length, context, limit);
    rows.push(...page);
    if (page.length < REMINDER_INVOICE_PAGE_SIZE) return rows;
    from += REMINDER_INVOICE_PAGE_SIZE;
  }
}
