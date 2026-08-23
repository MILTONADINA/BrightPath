import {
  assertMaterializationWithinLimit,
  EDGE_MATERIALIZATION_MAX_ROWS,
} from "./materialization-limit.ts";

type ReadPage<T> = { data: T[] | null; error: unknown };

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/**
 * Read a stable, explicitly ordered PostgREST query past max_rows.
 *
 * INV-TRUTH-006: `pageSize` bounds the DATABASE page, NOT the accumulated
 * result. Without the ceiling below, every consumer of this helper materialised
 * a row count that is a pure function of tenant size or of a caller-supplied
 * range — get-attendance-report takes `start_date`/`end_date` straight from the
 * request body — with no error path between "complete array" and isolate death.
 * The ceiling is fixed here and is NOT reachable from a request; the `limit`
 * parameter exists so tests can exercise the enforcement branch.
 */
export async function fetchAllPaginatedRows<T>(
  loadPage: (from: number, to: number) => PromiseLike<ReadPage<T>>,
  pageSize = 500,
  context = "Paginated edge read",
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
    throw new Error("Page size must be between 1 and 1000");
  }
  const rows: T[] = [];
  for (let from = 0;; from += pageSize) {
    const page = await loadPage(from, from + pageSize - 1);
    if (page.error) {
      throw new Error(
        `Paginated report query failed: ${errorText(page.error)}`,
      );
    }
    const batch = page.data ?? [];
    // Fail closed BEFORE the page enters memory, never after.
    assertMaterializationWithinLimit(rows.length, batch.length, context, limit);
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}
