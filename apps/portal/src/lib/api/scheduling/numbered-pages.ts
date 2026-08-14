import { backendApi } from '../backendApi';

interface NumberedPageMeta {
  total?: number;
  page?: number;
  limit?: number;
  hasMore?: boolean;
}

type NumberedPageBody<T> = T[] | {
  data?: T[];
  meta?: NumberedPageMeta;
};

/** Exhaust a server-bounded offset-paginated selector without losing later rows. */
export async function fetchAllNumberedRows<T>(
  path: string,
  params: Record<string, unknown> = {},
): Promise<T[]> {
  const rows: T[] = [];
  const limit = 100;
  let page = 1;

  while (true) {
    const response = await backendApi.get<NumberedPageBody<T>>(path, {
      params: { ...params, page, limit },
    });
    const body = response.data;

    // Preserve compatibility with endpoints that truthfully return a complete,
    // unpaginated array. Without metadata there is no safe next-page signal.
    if (Array.isArray(body)) return [...rows, ...body];

    const pageRows = body?.data ?? [];
    rows.push(...pageRows);
    const meta = body?.meta;
    const hasMore = meta?.hasMore ?? (
      typeof meta?.total === 'number' &&
      page * (meta.limit ?? limit) < meta.total
    );
    if (!hasMore) return rows;
    if (pageRows.length === 0) {
      throw new Error(`Paginated ${path} response claimed more rows but returned an empty page`);
    }
    page += 1;
  }
}
