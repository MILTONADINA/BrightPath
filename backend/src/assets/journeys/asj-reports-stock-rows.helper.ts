import { Prisma } from '@prisma/client';

/** One ledger group: item, unit, lot, recorded expiry and bucket. */
export interface StockLotGroup {
  item_id: string;
  unit: string;
  lot: string | null;
  expiry: Date | null;
  bucket: string;
  _sum: { quantity: Prisma.Decimal | null };
  expired: boolean;
}

/** A per item and unit quantity (held reservation total or open variance). */
export interface StockUnitSum {
  item_id: string;
  unit: string;
  quantity: Prisma.Decimal;
}

const BUCKETS = ['ON_HAND', 'IN_TRANSIT', 'QUARANTINED'] as const;
type Bucket = (typeof BUCKETS)[number];
type Sums = Record<Bucket, Prisma.Decimal>;

const zero = () => new Prisma.Decimal(0);
const emptySums = (): Sums => ({
  ON_HAND: zero(),
  IN_TRANSIT: zero(),
  QUARANTINED: zero(),
});
const isBucket = (b: string): b is Bucket =>
  (BUCKETS as readonly string[]).includes(b);
const sumStrings = (s: Sums) => ({
  onHand: s.ON_HAND.toFixed(),
  inTransit: s.IN_TRANSIT.toFixed(),
  quarantined: s.QUARANTINED.toFixed(),
});
const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

interface LotAcc {
  lot: string | null;
  expiry: Date | null;
  expired: boolean;
  sums: Sums;
}

interface UnitAcc {
  itemId: string;
  unit: string;
  sums: Sums;
  lots: Map<string, LotAcc>;
  committed: Prisma.Decimal;
  openCount: number;
  openQuantity: Prisma.Decimal;
}

/**
 * Assembles the stock report rows: one row per item and unit, in the page's
 * item order. Buckets and units never mix; a lot is keyed by its name and
 * recorded expiry, so two expiries of one lot stay visible. Every figure is
 * an exact decimal string.
 */
export function stockReportRows(
  itemIds: string[],
  lots: StockLotGroup[],
  held: StockUnitSum[],
  openVariances: StockUnitSum[],
) {
  const rows = new Map<string, UnitAcc>();
  const row = (itemId: string, unit: string): UnitAcc => {
    const key = JSON.stringify([itemId, unit]);
    let acc = rows.get(key);
    if (!acc) {
      acc = {
        itemId,
        unit,
        sums: emptySums(),
        lots: new Map(),
        committed: zero(),
        openCount: 0,
        openQuantity: zero(),
      };
      rows.set(key, acc);
    }
    return acc;
  };
  for (const g of lots) {
    if (!isBucket(g.bucket)) continue;
    const acc = row(g.item_id, g.unit);
    const quantity = g._sum.quantity ?? zero();
    acc.sums[g.bucket] = acc.sums[g.bucket].plus(quantity);
    const lotKey = JSON.stringify([g.lot, isoDay(g.expiry)]);
    const lot = acc.lots.get(lotKey) ?? {
      lot: g.lot,
      expiry: g.expiry,
      expired: g.expired,
      sums: emptySums(),
    };
    lot.sums[g.bucket] = lot.sums[g.bucket].plus(quantity);
    acc.lots.set(lotKey, lot);
  }
  for (const h of held) {
    const acc = row(h.item_id, h.unit);
    acc.committed = acc.committed.plus(h.quantity);
  }
  for (const v of openVariances) {
    const acc = row(v.item_id, v.unit);
    acc.openCount += 1;
    acc.openQuantity = acc.openQuantity.plus(v.quantity);
  }
  const order = new Map(itemIds.map((id, i) => [id, i]));
  return [...rows.values()]
    .sort(
      (a, b) =>
        (order.get(a.itemId) ?? itemIds.length) -
          (order.get(b.itemId) ?? itemIds.length) ||
        a.unit.localeCompare(b.unit),
    )
    .map((acc) => ({
      itemId: acc.itemId,
      unit: acc.unit,
      ...sumStrings(acc.sums),
      committed: acc.committed.toFixed(),
      available: acc.sums.ON_HAND.minus(acc.committed).toFixed(),
      lots: [...acc.lots.values()].map((l) => ({
        lot: l.lot,
        expiry: isoDay(l.expiry),
        expired: l.expired,
        ...sumStrings(l.sums),
      })),
      openVariances: {
        count: acc.openCount,
        quantity: acc.openQuantity.toFixed(),
      },
    }));
}
