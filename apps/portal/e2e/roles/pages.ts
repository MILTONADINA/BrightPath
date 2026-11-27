import type { ApiOutcome } from './support';

/** More pages than this means the list is not advancing: fail instead of looping. */
export const MAX_PAGES = 50;

type ListMeta = { hasMore?: unknown; nextCursor?: unknown; page?: unknown };

/**
 * The query suffix that asks for the next page of a list answer, or undefined on the last page (or for a
 * list that does not paginate). Lists page in one of two ways, and both continue only on `meta.hasMore === true`:
 *  - keyset: a non-empty string `meta.nextCursor` gives `&after=<cursor>`;
 *  - offset: an integer `meta.page` (for example /classes: `{ total, page, limit, hasMore }`) gives `&page=<page + 1>`.
 */
export function nextPageQuery(text: string): string | undefined {
  let meta: ListMeta | undefined;
  try {
    meta = (JSON.parse(text) as { meta?: ListMeta }).meta;
  } catch {
    return undefined;
  }
  if (meta?.hasMore !== true) return undefined;
  if (typeof meta.nextCursor === 'string' && meta.nextCursor.length > 0) return `&after=${encodeURIComponent(meta.nextCursor)}`;
  if (typeof meta.page === 'number' && Number.isInteger(meta.page) && meta.page >= 1) return `&page=${meta.page + 1}`;
  return undefined;
}

/**
 * Every page of a list, as one outcome: the first non-200 status wins and the texts are joined. A leak or
 * "own record present" check on page one alone stops meaning anything once the list outgrows a page (the
 * invoice list is ordered newest first by created_at, so the seeded invoice can sit beyond the first 100 rows).
 * `fetchPage` receives the query suffix for the page: '' for the first, then whatever nextPageQuery returned.
 */
export async function collectPages(fetchPage: (nextQuery: string) => Promise<ApiOutcome>): Promise<ApiOutcome> {
  const texts: string[] = [];
  let next = '';
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const res = await fetchPage(next);
    if (res.status !== 200) return res;
    texts.push(res.text);
    const following = nextPageQuery(res.text);
    if (following === undefined) return { status: 200, text: texts.join('\n') };
    next = following;
  }
  throw new Error(`The list still has a next page after ${MAX_PAGES} pages.`);
}
