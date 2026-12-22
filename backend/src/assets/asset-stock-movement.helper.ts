import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { type AssetCapabilityContext } from './asset-capability.helper';
import { isUniqueViolation } from './assets-identity.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { negativeStock, stockBalance } from './asset-stock-balance.helper';
import { stockMovementDigest } from './asset-stock-digest.helper';
import { withNegativeAttemptSignal } from './asset-stock-signals.helper';
import { assertNotIssuingExpiredStock } from './asset-stock-expiry.helper';
import { refreshStockProjection } from './asset-stock-reconciliation.helper';
import {
  assertStockItemOperable,
  lockStockItem,
  type StockItemRow,
} from './asset-stock-item.helper';
import { AssetStockMovementDto } from './dto/asset-stock-ledger.dto';

const POSITIVE_TYPES: readonly string[] = ['RECEIPT', 'RETURN', 'TRANSFER_IN'];

/** Sign convention: receipt, return and transfer-in add; the rest remove. */
function assertSignFollowsType(type: string, quantity: Prisma.Decimal): void {
  const positive = POSITIVE_TYPES.includes(type);
  if (quantity.isZero() || quantity.isPositive() !== positive) {
    throw new UnprocessableEntityException({
      code: 'STOCK.MOVEMENT.SIGN_INVALID',
      message: positive
        ? `${type} must add stock (a positive quantity).`
        : `${type} must remove stock (a negative quantity).`,
    });
  }
}

/** The negative-stock rule for one bucket; ON_HAND also protects held stock. */
export async function assertWithdrawalFits(
  tx: Prisma.TransactionClient,
  tenantId: string,
  item: StockItemRow,
  bucket: string,
  quantity: Prisma.Decimal,
): Promise<void> {
  const balance = await stockBalance(
    tx,
    tenantId,
    item.organization_id,
    item.id,
  );
  const source =
    bucket === 'IN_TRANSIT'
      ? balance.in_transit
      : bucket === 'QUARANTINED'
        ? balance.quarantined
        : balance.on_hand;
  if (source.plus(quantity).isNegative()) {
    throw negativeStock('That would take the stock below zero.');
  }
  if (
    bucket === 'ON_HAND' &&
    balance.on_hand.plus(quantity).lt(balance.committed)
  ) {
    throw negativeStock(
      'That would take available stock below the held amount.',
    );
  }
}

async function appendInTransaction(
  tx: Prisma.TransactionClient,
  ctx: AssetCapabilityContext,
  actorId: string,
  dto: AssetStockMovementDto,
  digest: string,
) {
  const item = await lockStockItem(tx, ctx.tenantId, ctx.scope, dto.itemId);
  const prior = await tx.stock_movements.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
  });
  if (prior) {
    if (prior.intent_digest !== digest) {
      throw intentReusedWithDifferentRequest('stock movement');
    }
    return { movement: prior, replayed: true };
  }
  assertStockItemOperable(item, dto.unit);
  const quantity = new Prisma.Decimal(dto.quantity);
  const bucket = dto.bucket ?? 'ON_HAND';
  if (quantity.isNegative()) {
    await withNegativeAttemptSignal(
      'asset.stock.movement.append',
      item.id,
      () => assertWithdrawalFits(tx, ctx.tenantId, item, bucket, quantity),
    );
    await assertNotIssuingExpiredStock(tx, ctx.tenantId, item, {
      type: dto.type,
      bucket,
      quantity,
      lot: dto.lot,
      expiry: dto.expiry,
    });
  }
  const movement = await tx.stock_movements.create({
    data: {
      tenant_id: ctx.tenantId,
      organization_id: item.organization_id,
      item_id: item.id,
      intent_id: dto.intent_id,
      intent_digest: digest,
      movement_type: dto.type,
      bucket,
      quantity,
      unit: dto.unit,
      lot: dto.lot ?? null,
      serial: dto.serial ?? null,
      expiry: dto.expiry ? new Date(dto.expiry) : null,
      source_ref: dto.source ?? null,
      destination_ref: dto.destination ?? null,
      reason: dto.reason,
      created_by: actorId,
    },
  });
  // FR-009/FR-011: current_quantity is a projection of the ON_HAND ledger.
  await refreshStockProjection(tx, ctx.tenantId, item.organization_id, item.id);
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      school_id: item.organization_id,
      user_id: actorId,
      action: 'CREATE',
      resource_type: 'StockMovement',
      resource_id: movement.id,
      changes: {
        event: 'asset.stock.movement.appended',
        type: dto.type,
        bucket,
        quantity: quantity.toString(),
        unit: dto.unit,
      },
      status: 'success',
    },
  });
  return { movement, replayed: false };
}

/**
 * FR-009/FR-010/FR-012/FR-014: appends one signed movement. In one transaction:
 * the item is locked inside the caller's tenant and school; a replay of the
 * intent returns the recorded movement (same digest) or refuses a changed body
 * (409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST); the class must be
 * enabled and the unit exact; a withdrawal may not take the bucket (or the
 * available stock) below zero; the movement and its audit row commit together.
 * A concurrent duplicate that loses the unique race is resolved to the winner.
 */
export async function appendStockMovementAtomic(
  prisma: PrismaService,
  ctx: AssetCapabilityContext,
  actorId: string,
  dto: AssetStockMovementDto,
) {
  assertSignFollowsType(dto.type, new Prisma.Decimal(dto.quantity));
  const digest = stockMovementDigest(dto);
  try {
    return await prisma.$transaction((tx) =>
      appendInTransaction(tx, ctx, actorId, dto, digest),
    );
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    const winner = await prisma.stock_movements.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
    });
    if (!winner) throw err;
    if (winner.intent_digest !== digest) {
      throw intentReusedWithDifferentRequest('stock movement');
    }
    return { movement: winner, replayed: true };
  }
}
