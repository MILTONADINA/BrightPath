import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { type StockItemRow } from './asset-stock-item.helper';

/** One withdrawal as the expiry rule sees it (signed, already negative). */
export interface StockWithdrawal {
  type: string;
  bucket: string;
  quantity: Prisma.Decimal;
  lot?: string | null;
  expiry?: string | Date | null;
}

/** Typed refusal for issuing stock that is past its recorded expiry. */
export function expiredLot(message: string): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'STOCK.LOT.EXPIRED',
    message,
  });
}

/** The first instant of the UTC day of `now`; an expiry date is usable through its own day. */
function startOfUtcDay(now: Date): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

export function isExpired(expiry: Date | null, now: Date): boolean {
  return expiry !== null && expiry.getTime() < startOfUtcDay(now);
}

export interface LotState {
  balance: Prisma.Decimal;
  expiry: Date | null;
}

/**
 * Per-lot balance of one bucket and the earliest expiry recorded for each lot
 * (fail closed when receipts of one lot disagree). Movements with no lot fall
 * into the `null` lot, which carries no expiry.
 */
export async function lotStates(
  tx: Prisma.TransactionClient,
  tenantId: string,
  item: StockItemRow,
  bucket: string,
): Promise<Map<string | null, LotState>> {
  const groups = await tx.stock_movements.groupBy({
    by: ['lot', 'expiry'],
    where: {
      tenant_id: tenantId,
      organization_id: item.organization_id,
      item_id: item.id,
      bucket,
    },
    _sum: { quantity: true },
  });
  const lots = new Map<string | null, LotState>();
  for (const g of groups) {
    const key = g.lot ?? null;
    const state = lots.get(key) ?? {
      balance: new Prisma.Decimal(0),
      expiry: null,
    };
    state.balance = state.balance.plus(g._sum.quantity ?? 0);
    const expiry = key === null ? null : (g.expiry ?? null);
    if (expiry && (!state.expiry || expiry < state.expiry)) {
      state.expiry = expiry;
    }
    lots.set(key, state);
  }
  return lots;
}

/**
 * BP-BLUEPRINT-0764-001 (lot expiry): expired stock is never issued. A
 * withdrawal from ON_HAND or IN_TRANSIT other than a DISPOSAL is refused with
 * 422 STOCK.LOT.EXPIRED when it carries a past expiry, names a lot whose
 * recorded expiry has passed, or (naming no lot) needs more than the stock held
 * outside expired lots. Disposal and withdrawals from QUARANTINED stay open, so
 * expired stock can still be written off; it reaches QUARANTINED only through
 * the paired POST /assets/stores/lots/quarantine-expired (quarantineExpiredLotAtomic).
 */
export async function assertNotIssuingExpiredStock(
  tx: Prisma.TransactionClient,
  tenantId: string,
  item: StockItemRow,
  w: StockWithdrawal,
  now: Date = new Date(),
): Promise<void> {
  if (w.type === 'DISPOSAL' || w.bucket === 'QUARANTINED') return;
  if (w.expiry && isExpired(new Date(w.expiry), now)) {
    throw expiredLot('That stock is past its expiry and cannot be issued.');
  }
  const lots = await lotStates(tx, tenantId, item, w.bucket);
  if (w.lot) {
    if (isExpired(lots.get(w.lot)?.expiry ?? null, now)) {
      throw expiredLot(`Lot ${w.lot} is past its expiry and cannot be issued.`);
    }
    return;
  }
  let usable = new Prisma.Decimal(0);
  for (const state of lots.values()) {
    if (isExpired(state.expiry, now)) continue;
    usable = usable.plus(state.balance);
  }
  if (usable.plus(w.quantity).isNegative()) {
    throw expiredLot(
      'Only expired stock could cover that issue; name an unexpired lot.',
    );
  }
}
