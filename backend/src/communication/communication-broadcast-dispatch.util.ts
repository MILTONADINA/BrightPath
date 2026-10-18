import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

/**
 * Broadcast recipient-resolution helpers.
 *
 * A broadcast legitimately targets the WHOLE tenant audience, so a fixed
 * `take` cap on the resolving findMany silently drops every recipient past the
 * cap — both undercounting recipient_count AND leaving those users with no
 * broadcast. These helpers cursor-page up to the fixed INV-TRUTH-006 safety
 * ceiling and chunk the id list for bounded fan-out.
 */

/**
 * Non-active profile statuses that must NOT receive a broadcast. A
 * deactivated/suspended account is excluded from the 'all' audience so a
 * disabled user is never notified. `status` defaults to 'active'.
 */
export const BROADCAST_EXCLUDED_STATUSES = [
  'suspended',
  'archived',
  'disabled',
  'inactive',
  'deactivated',
];

/**
 * Stable audience fingerprint persisted on broadcast_logs.subject so the 60s
 * idempotency dedup keys on the RESOLVED audience, not just broadcast_type +
 * content. all_parents and all_staff both arrive as type 'role' distinguished
 * only by filter_ids, so without this a staff broadcast sent right after a
 * parent broadcast with the same text would be wrongly suppressed.
 */
export function audienceKey(type: string, filterIds: string[]): string {
  const t = type || 'all';
  const ids = [...new Set(filterIds)].sort();
  return ids.length ? `${t}:${ids.join(',')}` : t;
}

/** Rows-per page for the cursor walk (each page is itself a capped findMany). */
export const RECIPIENT_PAGE_SIZE = 1000;

/** Recipients per delivery batch — bounds peak fan-out concurrency per request. */
export const RECIPIENT_SEND_BATCH = 1000;

/**
 * Cursor-page a findMany delegate across its result set until a short page.
 *
 * `fetch(cursor, take)` must issue a `take`-capped findMany ordered by `id`, seeked
 * past `cursor` (undefined on the first page), returning rows that carry the cursor
 * `id` plus whatever `pick` extracts. INV-TRUTH-006 / INV-VERIFY-013: database
 * page bounds do not bound the stitched audience, so charge the fixed ceiling.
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
    assertMaterializationWithinLimit(
      out.length,
      rows.length,
      'communication broadcast audience',
    );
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
