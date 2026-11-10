import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface StockBalance {
  on_hand: Prisma.Decimal;
  in_transit: Prisma.Decimal;
  quarantined: Prisma.Decimal;
  committed: Prisma.Decimal;
  available: Prisma.Decimal;
}

/**
 * FR-009/FR-011: every figure is derived from the signed ledger and the HELD
 * reservations; nothing here reads or writes a stored balance. The buckets stay
 * distinct, `committed` is the sum of HELD reservations (each counted once) and
 * `available` is on-hand minus committed.
 */
export async function stockBalance(
  db: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  itemId: string,
): Promise<StockBalance> {
  const [buckets, held] = await Promise.all([
    db.stock_movements.groupBy({
      by: ['bucket'],
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        item_id: itemId,
      },
      _sum: { quantity: true },
    }),
    db.stock_reservations.aggregate({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        item_id: itemId,
        state: 'HELD',
      },
      _sum: { quantity: true },
    }),
  ]);
  const sum = (bucket: string) =>
    buckets.find((b) => b.bucket === bucket)?._sum.quantity ??
    new Prisma.Decimal(0);
  const onHand = sum('ON_HAND');
  const committed = held._sum.quantity ?? new Prisma.Decimal(0);
  return {
    on_hand: onHand,
    in_transit: sum('IN_TRANSIT'),
    quarantined: sum('QUARANTINED'),
    committed,
    available: onHand.minus(committed),
  };
}

/** Typed refusal for a movement or hold that would take a balance below zero. */
export function negativeStock(message: string): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'STOCK.BALANCE.NEGATIVE',
    message,
  });
}
