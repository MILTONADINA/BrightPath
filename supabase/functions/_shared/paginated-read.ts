type ReadPage<T> = { data: T[] | null; error: unknown };

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/** Read a stable, explicitly ordered PostgREST query past max_rows. */
export async function fetchAllPaginatedRows<T>(
  loadPage: (from: number, to: number) => PromiseLike<ReadPage<T>>,
  pageSize = 500,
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
    rows.push(...batch);
    if (batch.length < pageSize) return rows;
  }
}
