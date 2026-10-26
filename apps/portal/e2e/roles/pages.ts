import type { ApiOutcome } from './support';

/** More pages than this means the cursor is not advancing: fail instead of looping. */
export const MAX_PAGES = 50;

/**
 * The cursor of the next page of a list answer, or undefined on the last page (or for a list that does not
 * paginate by cursor). Only `meta.hasMore === true` with a string `meta.nextCursor` continues.
 */
export function nextPageCursor(text: string): string | undefined {
  try {
    const meta = (JSON.parse(text) as { meta?: { hasMore?: unknown; nextCursor?: unknown } }).meta;
    return meta?.hasMore === true && typeof meta.nextCursor === 'string' && meta.nextCursor.length > 0 ? meta.nextCursor : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Every page of a list, as one outcome: the first non-200 status wins and the texts are joined. A leak or
 * "own record present" check on page one alone stops meaning anything once the list outgrows a page (the
 * invoice list is ordered newest first by created_at, so the seeded invoice can sit beyond the first 100 rows).
 */
export async function collectPages(fetchPage: (after: string | undefined) => Promise<ApiOutcome>): Promise<ApiOutcome> {
  const texts: string[] = [];
  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const res = await fetchPage(after);
    if (res.status !== 200) return res;
    texts.push(res.text);
    after = nextPageCursor(res.text);
    if (after === undefined) return { status: 200, text: texts.join('\n') };
  }
  throw new Error(`The list still has a next page after ${MAX_PAGES} pages.`);
}
