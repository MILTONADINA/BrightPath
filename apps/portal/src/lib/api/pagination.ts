export interface PageMeta {
  hasMore?: boolean;
  nextCursor?: string | null;
}

export interface PageResponse<T> {
  data: T | { data: T; meta?: PageMeta };
  meta?: PageMeta;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function unwrapPage<T>(response: PageResponse<T>): {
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
 * Walk a bounded keyset-paginated endpoint until its authoritative hasMore
 * signal turns false. A cursor must advance on every additional page so a bad
 * response fails loudly instead of silently truncating or looping forever.
 */
export async function fetchAllPages<T>(
  fetchPage: (after?: string) => Promise<PageResponse<T>>,
  isEmpty: (data: T) => boolean,
): Promise<T[]> {
  const pages: T[] = [];
  let after: string | undefined;
  const seenCursors = new Set<string>();

  while (true) {
    const current = unwrapPage(await fetchPage(after));
    if (isEmpty(current.data)) {
      // Preserve an empty first page for callers whose payload also carries
      // non-list data (for example, a zero-line statement summary).
      if (pages.length === 0) pages.push(current.data);
      break;
    }
    pages.push(current.data);
    if (current.meta?.hasMore !== true) break;
    const next = current.meta.nextCursor;
    if (!next || next === after || seenCursors.has(next)) {
      throw new Error("Paginated response did not advance its cursor");
    }
    seenCursors.add(next);
    after = next;
  }

  return pages;
}

export async function fetchAllRows<T>(
  fetchPage: (after?: string) => Promise<PageResponse<T[]>>,
): Promise<T[]> {
  const pages = await fetchAllPages(fetchPage, (rows) => rows.length === 0);
  return pages.flat();
}
