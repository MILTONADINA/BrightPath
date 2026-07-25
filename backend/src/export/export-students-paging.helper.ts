// PostgREST caps every response at `max_rows` (1000 for this project — see
// supabase/config.toml). An unbounded export select therefore returns a SHORT
// result with `error: null`, so an official register/report download silently
// loses every row past the cap. Page the read instead, and fail loudly if a
// tenant somehow exceeds the hard ceiling rather than shipping a short file.
export const EXPORT_PAGE_SIZE = 1000;
export const EXPORT_MAX_ROWS = 200_000;

export interface PagedResult<T> {
  data: T[] | null;
  error: { message: string } | null;
}

/** Runs one page of a PostgREST select for the inclusive `[from, to]` range. */
export type PagedSelect<T> = (
  from: number,
  to: number,
) => PromiseLike<PagedResult<T>>;

/**
 * Accumulates every page of `runPage` until a short page is returned. Any
 * Supabase error is propagated verbatim so the caller keeps its existing
 * log-then-scrub handling. Exceeding EXPORT_MAX_ROWS is reported as an error
 * (never a truncated success) so the export cannot look complete when it isn't.
 */
export async function fetchAllPages<T>(
  runPage: PagedSelect<T>,
  pageSize = EXPORT_PAGE_SIZE,
  maxRows = EXPORT_MAX_ROWS,
): Promise<PagedResult<T>> {
  const rows: T[] = [];
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const { data, error } = await runPage(offset, offset + pageSize - 1);
    if (error) return { data: null, error };
    const page = data || [];
    rows.push(...page);
    if (page.length < pageSize) return { data: rows, error: null };
  }
  return {
    data: null,
    error: {
      message: `export exceeded the ${maxRows}-row ceiling; narrow the export`,
    },
  };
}
