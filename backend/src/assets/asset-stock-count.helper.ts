import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { type AssetCapabilityContext } from './asset-capability.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { stockBalance } from './asset-stock-balance.helper';
import { refreshStockProjection } from './asset-stock-reconciliation.helper';
import {
  stockCorrectionDigest,
  stockCountDigest,
} from './asset-stock-digest.helper';
import {
  assertStockItemOperable,
  lockStockItem,
} from './asset-stock-item.helper';
import {
  AssetStockCorrectionDto,
  AssetStockCountDto,
} from './dto/asset-stock-ledger.dto';

/**
 * FR-011: records a physical count and, when it differs from the ledger, opens
 * one variance. The count never writes the ledger or any stored balance; a
 * correction is a separate, separately approved record.
 */
export async function recordStockCount(
  prisma: PrismaService,
  ctx: AssetCapabilityContext,
  actorId: string,
  dto: AssetStockCountDto,
) {
  const digest = stockCountDigest(dto);
  return prisma.$transaction(async (tx) => {
    const item = await lockStockItem(tx, ctx.tenantId, ctx.scope, dto.itemId);
    const prior = await tx.stock_counts.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.intent_digest !== digest) {
        throw intentReusedWithDifferentRequest('stock count');
      }
      const variance = await tx.stock_variances.findFirst({
        where: { tenant_id: ctx.tenantId, count_id: prior.id },
      });
      return { count: prior, variance, replayed: true };
    }
    assertStockItemOperable(item, dto.unit);
    const balance = await stockBalance(
      tx,
      ctx.tenantId,
      item.organization_id,
      item.id,
    );
    const counted = new Prisma.Decimal(dto.countedQuantity);
    const count = await tx.stock_counts.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: item.organization_id,
        item_id: item.id,
        intent_id: dto.intent_id,
        intent_digest: digest,
        counted_quantity: counted,
        expected_on_hand: balance.on_hand,
        unit: dto.unit,
        counted_by: actorId,
      },
    });
    const difference = counted.minus(balance.on_hand);
    const variance = difference.isZero()
      ? null
      : await tx.stock_variances.create({
          data: {
            tenant_id: ctx.tenantId,
            organization_id: item.organization_id,
            item_id: item.id,
            count_id: count.id,
            variance_quantity: difference,
            unit: dto.unit,
            opened_by: actorId,
          },
        });
    await tx.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        school_id: item.organization_id,
        user_id: actorId,
        action: 'CREATE',
        resource_type: 'StockCount',
        resource_id: count.id,
        changes: {
          event: 'asset.stock.count.recorded',
          counted: counted.toString(),
          expected: balance.on_hand.toString(),
          variance_id: variance?.id ?? null,
        },
        status: 'success',
      },
    });
    return { count, variance, replayed: false };
  });
}

/**
 * FR-011: the authorized correction of one variance. The approver must differ
 * from whoever opened it (403 STOCK.CORRECTION.SEPARATION_OF_DUTIES); the
 * variance is corrected once; and a count older than the latest movement is
 * refused (409 STOCK.COUNT.STALE) so a correction never writes a stale figure.
 * The ADJUSTMENT movement, the correction row and the audit row commit together.
 */
export async function approveStockCorrection(
  prisma: PrismaService,
  ctx: AssetCapabilityContext,
  actorId: string,
  varianceId: string,
  dto: AssetStockCorrectionDto,
) {
  const digest = stockCorrectionDigest(varianceId, dto);
  return prisma.$transaction(async (tx) => {
    const variance = await tx.stock_variances.findFirst({
      where: { id: varianceId, tenant_id: ctx.tenantId },
    });
    if (!variance) throw new NotFoundException('Variance not found');
    const item = await lockStockItem(
      tx,
      ctx.tenantId,
      ctx.scope,
      variance.item_id,
    );
    const prior = await tx.stock_corrections.findFirst({
      where: { tenant_id: ctx.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.intent_digest !== digest) {
        throw intentReusedWithDifferentRequest('stock correction');
      }
      return { correction: prior, replayed: true };
    }
    if (variance.opened_by === actorId) {
      throw new ForbiddenException({
        code: 'STOCK.CORRECTION.SEPARATION_OF_DUTIES',
        message:
          'The person who opened a variance cannot approve its correction.',
      });
    }
    if (
      await tx.stock_corrections.findFirst({
        where: { tenant_id: ctx.tenantId, variance_id: variance.id },
      })
    ) {
      throw new ConflictException('This variance is already corrected');
    }
    assertStockItemOperable(item, variance.unit);
    const count = await tx.stock_counts.findFirst({
      where: { id: variance.count_id, tenant_id: ctx.tenantId },
    });
    const moved = await tx.stock_movements.count({
      where: {
        tenant_id: ctx.tenantId,
        item_id: item.id,
        created_at: { gt: count?.counted_at ?? variance.created_at },
      },
    });
    if (moved > 0) {
      throw new ConflictException({
        code: 'STOCK.COUNT.STALE',
        message: 'Stock moved after this count. Record a new count first.',
      });
    }
    const movement = await tx.stock_movements.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: item.organization_id,
        item_id: item.id,
        intent_id: dto.intent_id,
        intent_digest: digest,
        movement_type: 'ADJUSTMENT',
        bucket: 'ON_HAND',
        quantity: variance.variance_quantity,
        unit: variance.unit,
        approved_by: actorId,
        reason: dto.reason,
        created_by: variance.opened_by,
      },
    });
    // FR-009: refresh the current_quantity projection from the ledger.
    await refreshStockProjection(
      tx,
      ctx.tenantId,
      item.organization_id,
      item.id,
    );
    const correction = await tx.stock_corrections.create({
      data: {
        tenant_id: ctx.tenantId,
        organization_id: item.organization_id,
        item_id: item.id,
        variance_id: variance.id,
        movement_id: movement.id,
        intent_id: dto.intent_id,
        intent_digest: digest,
        requested_by: variance.opened_by,
        approved_by: actorId,
        reason: dto.reason,
      },
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        school_id: item.organization_id,
        user_id: actorId,
        action: 'CREATE',
        resource_type: 'StockCorrection',
        resource_id: correction.id,
        changes: {
          event: 'asset.stock.correction.approved',
          variance_id: variance.id,
          movement_id: movement.id,
          quantity: variance.variance_quantity.toString(),
        },
        status: 'success',
      },
    });
    return { correction, replayed: false };
  });
}
