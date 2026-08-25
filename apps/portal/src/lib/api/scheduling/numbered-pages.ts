import { backendApi } from '../backendApi';
import { fetchAllNumberedRows as fetchAllBoundedNumberedRows } from '../pagination';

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
  const limit = 100;
  return fetchAllBoundedNumberedRows<T>(async (page) => {
    const response = await backendApi.get<NumberedPageBody<T>>(path, {
      params: { ...params, page, limit },
    });
    const body = response.data;

    // Preserve compatibility with endpoints that truthfully return a complete,
    // unpaginated array. Without metadata there is no safe next-page signal.
    if (Array.isArray(body)) return { data: body, meta: { hasMore: false } };

    const pageRows = body?.data ?? [];
    const meta = body?.meta;
    const hasMore = meta?.hasMore ?? (
      typeof meta?.total === 'number' &&
      page * (meta.limit ?? limit) < meta.total
    );
    return {
      data: pageRows,
      meta: meta ? { ...meta, hasMore } : undefined,
    };
  }, { resource: `Paginated ${path}` });
}
