import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

/**
 * Bulk-email audience-resolution helpers.
 *
 * A platform-admin mass email legitimately targets EVERY selected tenant's admin
 * roster, so a fixed `take` cap on the resolving findMany silently drops every
 * admin past the cap — undercounting the reported `recipients` AND leaving those
 * tenants' admins unemailed. These helpers cursor-page the role set up to the
 * fixed INV-TRUTH-006 safety ceiling and chunk profile lookups/fan-out.
 */

/** Rows-per-page for the cursor walk (each page is itself a capped findMany). */
export const ROLE_PAGE_SIZE = 1000;

/** User ids per profile-lookup chunk — bounds each `in (...)` fetch. */
export const PROFILE_CHUNK_SIZE = 1000;

/**
 * Cursor-page a findMany delegate across its result set until a short page.
 *
 * `fetch(cursor, take)` must issue a `take`-capped findMany ordered by `id`, seeked
 * past `cursor` (undefined on the first page), returning rows that carry the cursor
 * `id`. INV-TRUTH-006 / INV-VERIFY-013: a bounded page is not a bounded stitched
 * result, so the shared fixed ceiling is charged before each append.
 */
export async function collectAllRows<R extends { id: string }>(
  fetch: (cursor: string | undefined, take: number) => Promise<R[]>,
): Promise<R[]> {
  const out: R[] = [];
  let cursor: string | undefined;
  for (;;) {
    const rows = await fetch(cursor, ROLE_PAGE_SIZE);
    if (!rows.length) break;
    assertMaterializationWithinLimit(
      out.length,
      rows.length,
      'platform bulk audience',
    );
    out.push(...rows);
    if (rows.length < ROLE_PAGE_SIZE) break;
    cursor = rows[rows.length - 1].id;
  }
  return out;
}

/** Split ids into fixed-size chunks (last may be short); [] stays []. */
export function chunkIds(
  ids: string[],
  size: number = PROFILE_CHUNK_SIZE,
): string[][] {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += size) {
    chunks.push(ids.slice(i, i + size));
  }
  return chunks;
}
