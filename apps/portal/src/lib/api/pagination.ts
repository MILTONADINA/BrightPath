export interface PageMeta {
  hasMore?: boolean;
  nextCursor?: string | null;
  total?: number;
  page?: number;
  limit?: number;
}

export interface PageResponse<T> {
  data: T | { data: T; meta?: PageMeta };
  meta?: PageMeta;
}

export const DEFAULT_MATERIALIZATION_LIMIT = 10_000;

export class RowMaterializationLimitError extends Error {
  constructor(
    readonly resource: string,
    readonly limit: number,
  ) {
    super(
      `${resource} has more than ${limit} matching rows; narrow the request before loading the complete result`,
    );
    this.name = "RowMaterializationLimitError";
  }
}

export interface MaterializationOptions {
  maxRows?: number;
  resource?: string;
}

function assertWithinMaterializationLimit(
  count: number,
  options: MaterializationOptions,
): void {
  const limit = options.maxRows ?? DEFAULT_MATERIALIZATION_LIMIT;
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error("Pagination materialization limit must be a positive integer");
  }
  if (count > limit) {
    throw new RowMaterializationLimitError(
      options.resource ?? "Paginated request",
      limit,
    );
  }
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
  options: MaterializationOptions = {},
): Promise<T[]> {
  const rows: T[] = [];
  const seenCursors = new Set<string>();
  let after: string | undefined;

  while (true) {
    const current = unwrapPage(await fetchPage(after));
    const page = current.data;
    if (page.length === 0) return rows;
    assertWithinMaterializationLimit(rows.length + page.length, options);
    rows.push(...page);
    if (current.meta?.hasMore !== true) return rows;

    const next = current.meta.nextCursor;
    if (!next || next === after || seenCursors.has(next)) {
      throw new Error("Paginated response did not advance its cursor");
    }
    seenCursors.add(next);
    after = next;
  }
}

/** Exhaust a numbered-page endpoint using only authoritative server metadata. */
export async function fetchAllNumberedRows<T>(
  fetchPage: (page: number) => Promise<PageResponse<T[]>>,
  options: MaterializationOptions = {},
): Promise<T[]> {
  const rows: T[] = [];
  let page = 1;

  while (true) {
    const current = unwrapPage(await fetchPage(page));
    const meta = current.meta;
    assertWithinMaterializationLimit(rows.length + current.data.length, options);
    rows.push(...current.data);

    const hasMore = meta?.hasMore ?? (
      typeof meta?.total === "number" &&
      typeof meta?.page === "number" &&
      typeof meta?.limit === "number"
        ? meta.page * meta.limit < meta.total
        : undefined
    );
    if (hasMore === undefined) {
      throw new Error("Paginated response omitted authoritative page metadata");
    }
    if (!hasMore) return rows;
    if (current.data.length === 0) {
      throw new Error("Paginated response claimed more rows but returned an empty page");
    }
    if (meta?.page !== undefined && meta.page !== page) {
      throw new Error(`Paginated response returned page ${meta.page} while page ${page} was requested`);
    }
    page += 1;
  }
}
