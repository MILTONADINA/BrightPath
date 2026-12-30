import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { PrismaService } from '../prisma/prisma.service';
import { type AssetCapabilityContext } from './asset-capability.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { isExpired, lotStates } from './asset-stock-expiry.helper';
import {
  assertStockItemOperable,
  lockStockItem,
  type StockItemRow,
} from './asset-stock-item.helper';
import { assertWithdrawalFits } from './asset-stock-movement.helper';
import { refreshStockProjection } from './asset-stock-reconciliation.helper';
import { withNegativeAttemptSignal } from './asset-stock-signals.helper';
import { isUniqueViolation } from './assets-identity.helper';
import { AssetStockExpiredLotQuarantineDto } from './dto/asset-stock-ledger.dto';

const OPERATION = 'asset.stock.movement.append';

function lotRefusal(code: string, message: string) {
  return new UnprocessableEntityException({ code, message });
}

export function expiredLotQuarantineDigest(
  dto: AssetStockExpiredLotQuarantineDto,
): string {
  return idempotencyFingerprint('asset.stock.quarantine.expired_lot', {
    itemId: dto.itemId,
    lot: dto.lot,
    unit: dto.unit,
    reason: dto.reason,
  });
}

/**
 * The QUARANTINED leg needs its own ledger intent (unique per tenant); it is
 * derived from the caller's intent so a replay finds the same pair.
 */
export function quarantineLegIntent(tenantId: string, intentId: string) {
  const hex = idempotencyFingerprint('asset.stock.quarantine.in_leg', {
    tenantId,
    intentId,
  })
    .slice(0, 32)
    .split('');
  hex[12] = '5';
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const h = hex.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Both legs of a recorded move, read inside the caller's tenant and school. */
async function readPair(
  db: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  intentId: string,
  digest: string,
) {
  const where = { tenant_id: tenantId, organization_id: organizationId };
  const out = await db.stock_movements.findFirst({
    where: { ...where, intent_id: intentId },
  });
  if (!out) return null;
  if (out.intent_digest !== digest) {
    throw intentReusedWithDifferentRequest('expired-lot quarantine');
  }
  const into = await db.stock_movements.findFirst({
    where: { ...where, intent_id: quarantineLegIntent(tenantId, intentId) },
  });
  return { out, in: into, quantity: out.quantity.negated(), replayed: true };
}

async function moveInTransaction(
  tx: Prisma.TransactionClient,
  ctx: AssetCapabilityContext,
  actorId: string,
  dto: AssetStockExpiredLotQuarantineDto,
  digest: string,
  locked: (item: StockItemRow) => void,
) {
  const item = await lockStockItem(tx, ctx.tenantId, ctx.scope, dto.itemId);
  locked(item);
  const prior = await readPair(
    tx,
    ctx.tenantId,
    item.organization_id,
    dto.intent_id,
    digest,
  );
  if (prior) return prior;
  assertStockItemOperable(item, dto.unit);
  const lot = (await lotStates(tx, ctx.tenantId, item, 'ON_HAND')).get(dto.lot);
  if (!lot || !lot.balance.isPositive()) {
    throw lotRefusal(
      'STOCK.LOT.NOTHING_ON_HAND',
      `Lot ${dto.lot} has no stock on hand to quarantine.`,
    );
  }
  if (!isExpired(lot.expiry, new Date())) {
    throw lotRefusal(
      'STOCK.LOT.NOT_EXPIRED',
      `Lot ${dto.lot} is not past its expiry; only expired lots move here.`,
    );
  }
  const quantity = lot.balance;
  await withNegativeAttemptSignal(OPERATION, item.id, () =>
    assertWithdrawalFits(tx, ctx.tenantId, item, 'ON_HAND', quantity.negated()),
  );
  const leg = (
    intentId: string,
    type: string,
    bucket: string,
    signed: Prisma.Decimal,
  ) =>
    tx.stock_movements.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: item.organization_id,
        item_id: item.id,
        intent_id: intentId,
        intent_digest: digest,
        movement_type: type,
        bucket,
        quantity: signed,
        unit: dto.unit,
        lot: dto.lot,
        expiry: lot.expiry,
        source_ref: bucket === 'QUARANTINED' ? 'ON_HAND' : null,
        destination_ref: bucket === 'ON_HAND' ? 'QUARANTINED' : null,
        reason: dto.reason,
        created_by: actorId,
      },
    });
  const out = await leg(
    dto.intent_id,
    'TRANSFER_OUT',
    'ON_HAND',
    quantity.negated(),
  );
  const into = await leg(
    quarantineLegIntent(ctx.tenantId, dto.intent_id),
    'TRANSFER_IN',
    'QUARANTINED',
    quantity,
  );
  // FR-009/FR-011: current_quantity is a projection of the ON_HAND ledger.
  await refreshStockProjection(tx, ctx.tenantId, item.organization_id, item.id);
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      school_id: item.organization_id,
      user_id: actorId,
      action: 'CREATE',
      resource_type: 'StockMovement',
      resource_id: out.id,
      changes: {
        event: 'asset.stock.lot.expired_quarantined',
        lot: dto.lot,
        quantity: quantity.toString(),
        unit: dto.unit,
        quarantine_movement_id: into.id,
      },
      status: 'success',
    },
  });
  return { out, in: into, quantity, replayed: false };
}

/**
 * FR-012 (BP-BLUEPRINT-0764-001 lot expiry): moves the whole on-hand quantity
 * of one expired lot into QUARANTINED. In one transaction, after locking the
 * item inside the caller's tenant and school: a replay of the intent returns
 * the recorded pair (same digest) or refuses a changed body; a lot with nothing
 * on hand (422 STOCK.LOT.NOTHING_ON_HAND) or not yet expired (422
 * STOCK.LOT.NOT_EXPIRED) is refused; the withdrawal may not take on-hand or
 * available stock below zero; the paired TRANSFER_OUT (ON_HAND) and TRANSFER_IN
 * (QUARANTINED) movements, the projection refresh and the audit row commit
 * together. A concurrent duplicate that loses the unique race replays the winner.
 */
export async function quarantineExpiredLotAtomic(
  prisma: PrismaService,
  ctx: AssetCapabilityContext,
  actorId: string,
  dto: AssetStockExpiredLotQuarantineDto,
) {
  const digest = expiredLotQuarantineDigest(dto);
  const school: { id?: string } = {};
  try {
    return await prisma.$transaction((tx) =>
      moveInTransaction(tx, ctx, actorId, dto, digest, (item) => {
        school.id = item.organization_id;
      }),
    );
  } catch (err) {
    if (!isUniqueViolation(err) || !school.id) throw err;
    const winner = await readPair(
      prisma,
      ctx.tenantId,
      school.id,
      dto.intent_id,
      digest,
    );
    // The intent is already bound elsewhere in the tenant.
    if (!winner)
      throw intentReusedWithDifferentRequest('expired-lot quarantine');
    return winner;
  }
}
