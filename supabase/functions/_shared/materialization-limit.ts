/**
 * INV-TRUTH-006 — an exhaustive read MUST carry a ceiling the request cannot
 * exceed, and exceeding it MUST be reported as an error rather than silently
 * truncated or paged until the isolate dies.
 *
 * The backend has had this convention since R121
 * (`backend/src/common/materialization-limit.helper.ts`, 44 call sites); the
 * edge surface never received it. Every exhaustive pager under
 * `supabase/functions/` (`_shared/paginated-read.ts`,
 * `generate-pdf-report/report-query.ts`) bounded the DATABASE page and left the
 * ACCUMULATED result unbounded — a distinction that matters because the total
 * is a pure function of tenant size or of a caller-supplied range, so the only
 * two outcomes were a complete array or process death.
 *
 * The ceiling is a module constant on purpose: a request MUST NOT be able to
 * widen it, and no caller passes it in. Tests inject a smaller limit so the
 * enforcement branch itself is exercised (INV-VERIFY-001).
 */

/** Mirrors backend MATERIALIZATION_MAX_ROWS so both surfaces fail at one point. */
export const EDGE_MATERIALIZATION_MAX_ROWS = 200_000;

/**
 * Thrown when an exhaustive read would materialise more rows than the ceiling.
 * A distinct type so a handler can answer 413 with a stated, generic reason
 * instead of collapsing it into an opaque 500 (INV-SEC-005: no internal detail
 * in the response body).
 */
export class MaterializationLimitExceededError extends Error {
  readonly context: string;
  readonly limit: number;
  /** Safe to return to a caller: names the remedy, leaks no internals. */
  readonly publicMessage: string;

  constructor(context: string, limit: number) {
    super(
      `${context} exceeded the ${limit}-row materialisation ceiling; narrow the request`,
    );
    this.name = "MaterializationLimitExceededError";
    this.context = context;
    this.limit = limit;
    this.publicMessage =
      "This report is too large to generate; narrow the requested range";
  }
}

/**
 * Fail closed BEFORE the incoming page enters memory. Non-finite or negative
 * counts are treated as over the limit rather than trusted.
 */
export function assertMaterializationWithinLimit(
  materializedRows: number,
  incomingRows: number,
  context: string,
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): void {
  if (
    !Number.isSafeInteger(materializedRows) ||
    !Number.isSafeInteger(incomingRows) ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    materializedRows < 0 ||
    incomingRows < 0 ||
    materializedRows > limit - incomingRows
  ) {
    throw new MaterializationLimitExceededError(context, limit);
  }
}

type Page<T> = { data: T[] | null; error: unknown };
type PageLoader<T> = (from: number, to: number) => PromiseLike<Page<T>>;

/**
 * Wrap a page loader so the pager it feeds can never accumulate past the
 * ceiling. Works with ANY exhaustive pager, which is why the fix lands here
 * rather than inside one pager: `generate-pdf-report` accumulates through
 * `fetchAllReportRows`, the shared functions through `fetchAllPaginatedRows`.
 *
 * A page carrying `{ error }` is passed through untouched so the pager keeps
 * owning query-failure reporting (supabase-js resolves, never throws).
 */
export function boundedPageLoader<T>(
  loadPage: PageLoader<T>,
  context: string,
  limit: number = EDGE_MATERIALIZATION_MAX_ROWS,
): PageLoader<T> {
  let materialized = 0;
  return async (from: number, to: number) => {
    const page = await loadPage(from, to);
    if (page.error) return page;
    const incoming = page.data?.length ?? 0;
    assertMaterializationWithinLimit(materialized, incoming, context, limit);
    materialized += incoming;
    return page;
  };
}
