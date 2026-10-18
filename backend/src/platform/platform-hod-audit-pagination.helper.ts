import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

const AUDIT_SCAN_PAGE_SIZE = 250;

/**
 * INV-TRUTH-004: exhaust every stable id page before an audit response treats
 * the tenant catalogue as complete. `toCursorPage` keeps the same N+1 / first-
 * unseen cursor convention as the public keyset endpoints.
 */
export async function completePlatformAuditIdScan<
  Row extends { id: string; created_at: Date | string | null },
>(
  load: (
    cursorArgs: ReturnType<typeof createdAtCursorArgs>,
    take: number,
  ) => Promise<Row[]>,
): Promise<Row[]> {
  const rows: Row[] = [];
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const page = toCursorPage(
      await load(createdAtCursorArgs(cursor), AUDIT_SCAN_PAGE_SIZE + 1),
      AUDIT_SCAN_PAGE_SIZE,
      0,
    );
    assertMaterializationWithinLimit(
      rows.length,
      page.data.length,
      'platform HOD audit scan',
    );
    rows.push(...page.data);
    if (!page.meta.nextCursor) return rows;
    cursor = decodeCreatedAtCursor(page.meta.nextCursor);
  }
}
