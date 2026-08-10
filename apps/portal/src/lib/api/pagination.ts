export interface PageMeta {
  hasMore?: boolean;
}

export interface PageResponse<T> {
  data: T | { data: T; meta?: PageMeta };
  meta?: PageMeta;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function unwrapPage<T>(response: PageResponse<T>): {
  data: T;
  meta?: PageMeta;
} {
  const body = response.data;
  if (isRecord(body) && "data" in body && "meta" in body) {
    return {
      data: body.data as T,
      meta: isRecord(body.meta) ? (body.meta as PageMeta) : undefined,
    };
  }
  return { data: body as T, meta: response.meta };
}

/**
 * Walk a bounded offset-paginated endpoint until its authoritative hasMore
 * signal turns false. An empty page always terminates the walk as a safety net
 * for stale metadata, preventing an unbounded request loop.
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<PageResponse<T>>,
  isEmpty: (data: T) => boolean,
): Promise<T[]> {
  const pages: T[] = [];
  let page = 1;

  while (true) {
    const current = unwrapPage(await fetchPage(page));
    if (isEmpty(current.data)) {
      // Preserve an empty first page for callers whose payload also carries
      // non-list data (for example, a zero-line statement summary).
      if (pages.length === 0) pages.push(current.data);
      break;
    }
    pages.push(current.data);
    if (current.meta?.hasMore !== true) break;
    page += 1;
  }

  return pages;
}

export async function fetchAllRows<T>(
  fetchPage: (page: number) => Promise<PageResponse<T[]>>,
): Promise<T[]> {
  const pages = await fetchAllPages(fetchPage, (rows) => rows.length === 0);
  return pages.flat();
}
