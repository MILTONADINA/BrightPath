import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { type AssetCapabilityContext } from './asset-capability.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { negativeStock, stockBalance } from './asset-stock-balance.helper';
import { assertNotIssuingExpiredStock } from './asset-stock-expiry.helper';
import { stockReservationDigest } from './asset-stock-digest.helper';
import { refreshStockProjection } from './asset-stock-reconciliation.helper';
import {
  assertStockItemOperable,
  lockStockItem,
} from './asset-stock-item.helper';
import { AssetStockReservationDto } from './dto/asset-stock-ledger.dto';

function staleReservation(): ConflictException {
  return new ConflictException({
    code: 'STOCK.RESERVATION.STALE',
    message: 'This reservation changed or was already resolved. Reload it.',
  });
}

function need<T>(value: T | undefined, field: string): T {
  if (value === undefined) {
    throw new UnprocessableEntityException(`${field} is required`);
  }
  return value;
}

async function audit(
  tx: Prisma.TransactionClient,
  ctx: AssetCapabilityContext,
  actorId: string,
  organizationId: string,
  reservationId: string,
  event: string,
  quantity: Prisma.Decimal,
) {
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      school_id: organizationId,
      user_id: actorId,
      action: 'UPDATE',
      resource_type: 'StockReservation',
      resource_id: reservationId,
      changes: { event, quantity: quantity.toString() },
      status: 'success',
    },
  });
}

/** HELD counts once: a hold may not exceed the available stock. */
async function hold(
  tx: Prisma.TransactionClient,
  ctx: AssetCapabilityContext,
  actorId: string,
  dto: AssetStockReservationDto,
  digest: string,
) {
  const item = await lockStockItem(
    tx,
    ctx.tenantId,
    ctx.scope,
    need(dto.itemId, 'itemId'),
  );
  const prior = await tx.stock_reservations.findFirst({
    where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
  });
  if (prior) {
    if (prior.intent_digest !== digest) {
      throw intentReusedWithDifferentRequest('reservation');
    }
    return { reservation: prior, replayed: true };
  }
  assertStockItemOperable(item, need(dto.unit, 'unit'));
  const quantity = new Prisma.Decimal(need(dto.quantity, 'quantity'));
  if (quantity.lte(0))
    throw negativeStock('A hold must be a positive quantity.');
  const balance = await stockBalance(
    tx,
    ctx.tenantId,
    item.organization_id,
    item.id,
  );
  if (balance.available.lt(quantity)) {
    throw negativeStock('Not enough available stock to hold that quantity.');
  }
  const reservation = await tx.stock_reservations.create({
    data: {
      tenant_id: ctx.tenantId,
      organization_id: item.organization_id,
      item_id: item.id,
      intent_id: dto.intent_id,
      intent_digest: digest,
      quantity,
      unit: item.unit ?? '',
      reason: need(dto.reason, 'reason'),
      created_by: actorId,
    },
  });
  await audit(
    tx,
    ctx,
    actorId,
    item.organization_id,
    reservation.id,
    'asset.stock.reservation.held',
    quantity,
  );
  return { reservation, replayed: false };
}

/**
 * RELEASE or CONSUME: a compare-and-set on (state HELD, state_version). A
 * CONSUME appends the ISSUE movement in the same transaction and records it on
 * the reservation, so the hold is replaced by exactly one issue.
 */
async function resolve(
  tx: Prisma.TransactionClient,
  ctx: AssetCapabilityContext,
  actorId: string,
  dto: AssetStockReservationDto,
  digest: string,
) {
  const reservationId = need(dto.reservationId, 'reservationId');
  const expected = need(dto.expectedStateVersion, 'expectedStateVersion');
  const found = await tx.stock_reservations.findFirst({
    where: { id: reservationId, tenant_id: ctx.tenantId },
  });
  if (!found) throw new NotFoundException('Reservation not found');
  const item = await lockStockItem(tx, ctx.tenantId, ctx.scope, found.item_id);
  const replay = await tx.stock_reservations.findFirst({
    where: { tenant_id: ctx.tenantId, resolution_intent_id: dto.intent_id },
  });
  if (replay) {
    if (replay.resolution_digest !== digest) {
      throw intentReusedWithDifferentRequest('reservation');
    }
    return { reservation: replay, replayed: true };
  }
  if (found.state !== 'HELD' || found.state_version !== expected) {
    throw staleReservation();
  }
  let movementId: string | null = null;
  if (dto.action === 'CONSUME') {
    const balance = await stockBalance(
      tx,
      ctx.tenantId,
      item.organization_id,
      item.id,
    );
    if (balance.on_hand.lt(found.quantity)) {
      throw negativeStock('On-hand stock cannot cover this consumption.');
    }
    await assertNotIssuingExpiredStock(tx, ctx.tenantId, item, {
      type: 'ISSUE',
      bucket: 'ON_HAND',
      quantity: found.quantity.negated(),
    });
    const movement = await tx.stock_movements.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: item.organization_id,
        item_id: item.id,
        intent_id: dto.intent_id,
        intent_digest: digest,
        movement_type: 'ISSUE',
        bucket: 'ON_HAND',
        quantity: found.quantity.negated(),
        unit: found.unit,
        reason: `Consumed reservation ${found.id}`,
        created_by: actorId,
      },
    });
    movementId = movement.id;
    // FR-009: refresh the current_quantity projection from the ledger.
    await refreshStockProjection(
      tx,
      ctx.tenantId,
      item.organization_id,
      item.id,
    );
  }
  const { count } = await tx.stock_reservations.updateMany({
    where: {
      id: found.id,
      tenant_id: ctx.tenantId,
      organization_id: item.organization_id,
      state: 'HELD',
      state_version: expected,
    },
    data: {
      state: dto.action === 'CONSUME' ? 'CONSUMED' : 'RELEASED',
      state_version: expected + 1,
      resolution_intent_id: dto.intent_id,
      resolution_digest: digest,
      resolved_by: actorId,
      resolved_at: new Date(),
      consumed_movement_id: movementId,
    },
  });
  if (count !== 1) throw staleReservation();
  const reservation = await tx.stock_reservations.findFirst({
    where: { id: found.id, tenant_id: ctx.tenantId },
  });
  if (!reservation) throw staleReservation();
  await audit(
    tx,
    ctx,
    actorId,
    item.organization_id,
    found.id,
    dto.action === 'CONSUME'
      ? 'asset.stock.reservation.consumed'
      : 'asset.stock.reservation.released',
    found.quantity,
  );
  return { reservation, replayed: false };
}

/** FR-009/FR-017: hold, release or consume one reservation, counted once. */
export async function applyStockReservation(
  prisma: PrismaService,
  ctx: AssetCapabilityContext,
  actorId: string,
  dto: AssetStockReservationDto,
) {
  const digest = stockReservationDigest(dto);
  return prisma.$transaction((tx) =>
    dto.action === 'HOLD'
      ? hold(tx, ctx, actorId, dto, digest)
      : resolve(tx, ctx, actorId, dto, digest),
  );
}
