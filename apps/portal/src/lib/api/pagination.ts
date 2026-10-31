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
    readonly limit: number
  ) {
    super(
      `${resource} has more than ${limit} matching rows; narrow the request before loading the complete result`
    );
    this.name = 'RowMaterializationLimitError';
  }
}

export interface MaterializationOptions {
  maxRows?: number;
  resource?: string;
}

export function assertWithinMaterializationLimit(
  count: number,
  options: MaterializationOptions
): void {
  const limit = options.maxRows ?? DEFAULT_MATERIALIZATION_LIMIT;
  if (!Number.isInteger(limit) || limit < 1) {
    throw new Error('Pagination materialization limit must be a positive integer');
  }
  if (count > limit) {
    throw new RowMaterializationLimitError(options.resource ?? 'Paginated request', limit);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function unwrapPage<T>(response: PageResponse<T>): {
  data: T;
  meta?: PageMeta;
} {
  const body = response.data;
  if (isRecord(body) && 'data' in body && ('meta' in body || Array.isArray(body.data))) {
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
  options: MaterializationOptions = {}
): Promise<T[]> {
  const pages: T[] = [];
  let materializedItems = 0;
  let after: string | undefined;
  const seenCursors = new Set<string>();

  while (true) {
    const current = unwrapPage(await fetchPage(after));
    if (isEmpty(current.data)) {
      if (current.meta?.hasMore === true) {
        throw new Error('Paginated response claimed more data but returned an empty page');
      }
      // Preserve an empty first page for callers whose payload also carries
      // non-list data (for example, a zero-line statement summary).
      if (pages.length === 0) pages.push(current.data);
      break;
    }
    const pageItems = Array.isArray(current.data) ? current.data.length : 1;
    assertWithinMaterializationLimit(materializedItems + pageItems, options);
    materializedItems += pageItems;
    pages.push(current.data);
    if (current.meta?.hasMore !== true) break;
    const next = current.meta.nextCursor;
    if (!next || next === after || seenCursors.has(next)) {
      throw new Error('Paginated response did not advance its cursor');
    }
    seenCursors.add(next);
    after = next;
  }

  return pages;
}

export async function fetchAllRows<T>(
  fetchPage: (after?: string) => Promise<PageResponse<T[]>>,
  options: MaterializationOptions = {}
): Promise<T[]> {
  const rows: T[] = [];
  const seenCursors = new Set<string>();
  let after: string | undefined;
  const paginationLabel = options.resource
    ? `${options.resource} pagination`
    : 'Paginated response';

  while (true) {
    const current = unwrapPage(await fetchPage(after));
    const page = current.data;
    if (!Array.isArray(page)) {
      throw new Error(`${paginationLabel} omitted its row array`);
    }
    if (page.length === 0) {
      if (current.meta?.hasMore === true) {
        throw new Error(`${paginationLabel} claimed more rows but returned an empty page`);
      }
      return rows;
    }
    assertWithinMaterializationLimit(rows.length + page.length, options);
    rows.push(...page);
    if (current.meta?.hasMore !== true) return rows;

    const next = current.meta.nextCursor;
    if (!next || next === after || seenCursors.has(next)) {
      throw new Error(`${paginationLabel} did not advance its cursor`);
    }
    seenCursors.add(next);
    after = next;
  }
}

/** Exhaust a numbered-page endpoint using only authoritative server metadata. */
export async function fetchAllNumberedRows<T>(
  fetchPage: (page: number) => Promise<PageResponse<T[]>>,
  options: MaterializationOptions = {}
): Promise<T[]> {
  const rows: T[] = [];
  const paginationLabel = options.resource
    ? `${options.resource} pagination`
    : 'Paginated response';
  let page = 1;

  while (true) {
    const current = unwrapPage(await fetchPage(page));
    const meta = current.meta;
    const pageRows = current.data;
    if (!Array.isArray(pageRows)) {
      throw new Error(`${paginationLabel} omitted its row array`);
    }
    assertWithinMaterializationLimit(rows.length + pageRows.length, options);
    rows.push(...pageRows);

    const hasMore =
      meta?.hasMore ??
      (typeof meta?.total === 'number' &&
      typeof meta?.page === 'number' &&
      typeof meta?.limit === 'number'
        ? meta.page * meta.limit < meta.total
        : undefined);
    if (hasMore === undefined) {
      throw new Error('Paginated response omitted authoritative page metadata');
    }
    if (!hasMore) return rows;
    if (pageRows.length === 0) {
      throw new Error('Paginated response claimed more rows but returned an empty page');
    }
    if (meta?.page !== undefined && meta.page !== page) {
      throw new Error(
        `Paginated response returned page ${meta.page} while page ${page} was requested`
      );
    }
    page += 1;
  }
}

/** Largest `limit` the backend accepts on a plain-array page-window route. */
export const WINDOWED_PAGE_SIZE = 100;

/**
 * Exhaust a plain-array route that takes `page`/`limit` and returns NO
 * metadata (for example `GET /student-enrollments`). The route contract is: a
 * page shorter than `limit` is the last one, a full page means "request
 * page + 1". Reading page 1 only silently truncates at 100 rows.
 */
export async function fetchAllWindowedRows<T>(
  fetchPage: (page: number, limit: number) => Promise<{ data: T[] }>,
  options: MaterializationOptions = {}
): Promise<T[]> {
  const rows: T[] = [];
  const paginationLabel = options.resource
    ? `${options.resource} pagination`
    : 'Paginated response';

  for (let page = 1; ; page += 1) {
    const { data } = await fetchPage(page, WINDOWED_PAGE_SIZE);
    if (!Array.isArray(data)) {
      throw new Error(`${paginationLabel} omitted its row array`);
    }
    assertWithinMaterializationLimit(rows.length + data.length, options);
    rows.push(...data);
    if (data.length < WINDOWED_PAGE_SIZE) return rows;
  }
}
