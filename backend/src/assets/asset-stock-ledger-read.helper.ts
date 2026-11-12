import { PrismaService } from '../prisma/prisma.service';
import {
  type AssetLeafContext,
  decimalString,
  isoDate,
  keysetAfterTime,
  keysetPage,
  pageSize,
  readLeafStockItem,
} from './asset-stock-model.helper';
import { AssetStockModelPageQueryDto } from './dto/asset-stock-model.dto';

/**
 * US-59.4 (FR-009/FR-011): read-only views of the four separate stock records
 * for one item: the signed movement ledger, reservations, physical counts and
 * variances. Each is keyset-paged (default 25, max 100) by (time, id) and
 * carries the tenant, the item's school leaf and the item id. None of these
 * reads edits a balance; the balance route is unchanged.
 */
export type StockRecordKind =
  'movements' | 'reservations' | 'counts' | 'variances';

export async function readStockRecords(
  prisma: PrismaService,
  ctx: AssetLeafContext,
  itemId: string,
  kind: StockRecordKind,
  query: AssetStockModelPageQueryDto,
) {
  const size = pageSize(query.limit);
  return prisma.$transaction(async (tx) => {
    const item = await readLeafStockItem(tx, ctx, itemId);
    const scope = {
      tenant_id: ctx.tenantId,
      organization_id: item.organization_id,
      item_id: item.id,
    };
    const head = { item_id: item.id, unit: item.unit };
    if (kind === 'movements') {
      const rows = await tx.stock_movements.findMany({
        where: { ...scope, ...keysetAfterTime('occurred_at', query.cursor) },
        orderBy: [{ occurred_at: 'asc' }, { id: 'asc' }],
        take: size + 1,
      });
      const page = keysetPage(rows, size, (r) => r.occurred_at);
      return {
        ...head,
        next_cursor: page.next_cursor,
        items: page.items.map((m) => ({
          id: m.id,
          movement_type: m.movement_type,
          bucket: m.bucket,
          quantity: m.quantity.toString(),
          unit: m.unit,
          lot: m.lot,
          serial: m.serial,
          expiry: isoDate(m.expiry),
          source_ref: m.source_ref,
          destination_ref: m.destination_ref,
          approved_by: m.approved_by,
          reason: m.reason,
          occurred_at: m.occurred_at.toISOString(),
        })),
      };
    }
    if (kind === 'reservations') {
      const rows = await tx.stock_reservations.findMany({
        where: { ...scope, ...keysetAfterTime('created_at', query.cursor) },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: size + 1,
      });
      const page = keysetPage(rows, size, (r) => r.created_at);
      return {
        ...head,
        next_cursor: page.next_cursor,
        items: page.items.map((r) => ({
          id: r.id,
          quantity: r.quantity.toString(),
          unit: r.unit,
          state: r.state,
          state_version: r.state_version,
          reason: r.reason,
          created_at: r.created_at.toISOString(),
          resolved_at: r.resolved_at ? r.resolved_at.toISOString() : null,
        })),
      };
    }
    if (kind === 'counts') {
      const rows = await tx.stock_counts.findMany({
        where: { ...scope, ...keysetAfterTime('counted_at', query.cursor) },
        orderBy: [{ counted_at: 'asc' }, { id: 'asc' }],
        take: size + 1,
      });
      const page = keysetPage(rows, size, (r) => r.counted_at);
      return {
        ...head,
        next_cursor: page.next_cursor,
        items: page.items.map((c) => ({
          id: c.id,
          counted_quantity: c.counted_quantity.toString(),
          expected_on_hand: c.expected_on_hand.toString(),
          unit: c.unit,
          counted_by: c.counted_by,
          counted_at: c.counted_at.toISOString(),
        })),
      };
    }
    const rows = await tx.stock_variances.findMany({
      where: { ...scope, ...keysetAfterTime('created_at', query.cursor) },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: size + 1,
    });
    const page = keysetPage(rows, size, (r) => r.created_at);
    const corrected = new Set(
      page.items.length === 0
        ? []
        : (
            await tx.stock_corrections.findMany({
              where: {
                ...scope,
                variance_id: { in: page.items.map((v) => v.id) },
              },
              select: { variance_id: true },
              take: page.items.length,
            })
          ).map((c) => c.variance_id),
    );
    return {
      ...head,
      next_cursor: page.next_cursor,
      items: page.items.map((v) => ({
        id: v.id,
        count_id: v.count_id,
        variance_quantity: decimalString(v.variance_quantity) ?? '0',
        unit: v.unit,
        corrected: corrected.has(v.id),
        created_at: v.created_at.toISOString(),
      })),
    };
  });
}
