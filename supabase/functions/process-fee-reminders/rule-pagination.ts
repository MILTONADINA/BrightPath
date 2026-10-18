import { fetchAllPaginatedRows } from "../_shared/paginated-read.ts";

export const REMINDER_RULE_PAGE_SIZE = 100;

type RulePage<T> = {
  data: T[] | null;
  error: unknown;
};

/**
 * Read the complete, stable active-rule set without trusting PostgREST's
 * response cap as totality (INV-TRUTH-004). The shared pager also enforces the
 * non-request-widenable materialisation ceiling required by INV-TRUTH-006.
 */
export function fetchAllActiveReminderRules<T>(
  loadPage: (from: number, to: number) => PromiseLike<RulePage<T>>,
): Promise<T[]> {
  return fetchAllPaginatedRows(
    loadPage,
    REMINDER_RULE_PAGE_SIZE,
    "Fee-reminder active-rule scan",
  );
}
