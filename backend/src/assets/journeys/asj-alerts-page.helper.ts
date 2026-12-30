import { createHash } from 'node:crypto';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../../common/bound-list-cursor.helper';
import type { AlertRow } from './asj-alerts.helper';

/**
 * INV-VERIFY-203 (pre-flight row G4.2): FR-016 alerts page by keyset, never by
 * offset. Every alert has one unique, order-defining key:
 *   - expiry rows `E|<expiry>|<item_id>|<unit+lot digest>` (the SQL groups by
 *     item, unit, lot and expiry, so the tuple is unique; the 78-bit digest
 *     keeps the key inside the bound cursor's 64-character key);
 *   - low-stock rows `L|<item_id>` (one row per item).
 * Ordering is by that key, so expiring lots come first by day and a page seeks
 * past the last key returned: an alert that appears or clears between pages
 * moves no other alert, and no alert repeats or is skipped. The cursor is bound
 * to this endpoint, the school and the tenant; it never grants access.
 */

export function alertKey(row: AlertRow): string {
  if (row.kind === 'LOW_STOCK') return `L|${row.item_id}`;
  const lot = createHash('sha256')
    .update(JSON.stringify([row.unit, row.lot]))
    .digest('base64url')
    .slice(0, 13);
  return `E|${row.expiry}|${row.item_id}|${lot}`;
}

export function alertsCursorBinding(
  tenantId: string,
  organizationId: string,
): ListCursorBinding & { keyKind: 'id' } {
  return {
    endpoint: 'GET /assets/stores/alerts',
    keyKind: 'id',
    filter: { organizationId },
    tenantId,
    schoolIds: [organizationId],
  };
}

/** One LIVE_KEYSET page of the recomputed alert set after `cursor`. */
export function alertsKeysetPage(
  rows: readonly AlertRow[],
  cursor: string | undefined,
  take: number,
  binding: ListCursorBinding & { keyKind: 'id' },
  truncated: boolean,
) {
  const after = decodeListCursorId(cursor, binding);
  const keyed = rows
    .map((row) => ({ key: alertKey(row), row }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const rest = after === undefined ? keyed : keyed.filter((k) => k.key > after);
  const page = rest.slice(0, take);
  const hasMore = rest.length > take;
  return {
    data: page.map((k) => k.row),
    pagination: 'LIVE_KEYSET' as const,
    next_cursor: hasMore
      ? encodeListCursor(page[page.length - 1].key, binding)
      : null,
    // `page` is retired offset paging: always 1 (pages follow next_cursor).
    meta: { page: 1, limit: take, total: rows.length, hasMore, truncated },
  };
}
