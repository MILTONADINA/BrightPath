import { assertMaterializationWithinLimit } from '../../common/materialization-limit.helper';

export const EVERY_ROW_PAGE = 1000;

/**
 * INV-TRUTH-004: a read that decides authority is complete or refused, never
 * silently cut. `page` reads at most `EVERY_ROW_PAGE` rows ordered by id,
 * those whose id is greater than `after.gt`. Paging on the id value, not on a
 * row, stays complete when the last row read is deleted meanwhile.
 */
export async function everyRow<Row extends { id: string }>(
  context: string,
  page: (after: { gt: string } | undefined) => Promise<Row[]>,
): Promise<Row[]> {
  const rows: Row[] = [];
  let after: { gt: string } | undefined;
  for (;;) {
    const read = await page(after);
    assertMaterializationWithinLimit(rows.length, read.length, context);
    for (const row of read) rows.push(row);
    if (read.length < EVERY_ROW_PAGE) return rows;
    after = { gt: read[read.length - 1].id };
  }
}
