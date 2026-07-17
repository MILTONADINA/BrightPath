/**
 * Broadcast recipient-resolution helpers.
 *
 * A broadcast legitimately targets the WHOLE tenant audience, so a fixed
 * `take` cap on the resolving findMany silently drops every recipient past the
 * cap — both undercounting recipient_count AND leaving those users with no
 * broadcast. These helpers cursor-page the full result set (no row cap on the
 * reported audience) and chunk the id list for a bounded, non-timeout fan-out.
 */

/** Rows-per page for the cursor walk (each page is itself a capped findMany). */
export const RECIPIENT_PAGE_SIZE = 1000;

/** Recipients per delivery batch — bounds peak fan-out concurrency per request. */
export const RECIPIENT_SEND_BATCH = 1000;

/**
 * Cursor-page a findMany delegate across its ENTIRE result set — no audience-wide
 * cap — accumulating one collected value per row until a short page ends the walk.
 *
 * `fetch(cursor, take)` must issue a `take`-capped findMany ordered by `id`, seeked
 * past `cursor` (undefined on the first page), returning rows that carry the cursor
 * `id` plus whatever `pick` extracts. Because every page is `take`-bounded there is
 * no unbounded scan; the loop simply stitches the pages together.
 */
export async function collectPagedIds<R extends { id: string }>(
  fetch: (cursor: string | undefined, take: number) => Promise<R[]>,
  pick: (row: R) => string,
): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  for (;;) {
    const rows = await fetch(cursor, RECIPIENT_PAGE_SIZE);
    if (!rows.length) break;
    for (const row of rows) out.push(pick(row));
    if (rows.length < RECIPIENT_PAGE_SIZE) break;
    cursor = rows[rows.length - 1].id;
  }
  return out;
}

/** Split ids into fixed-size batches (last batch may be short); [] stays []. */
export function batchRecipients(ids: string[]): string[][] {
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += RECIPIENT_SEND_BATCH) {
    batches.push(ids.slice(i, i + RECIPIENT_SEND_BATCH));
  }
  return batches;
}
