import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetCapability } from './asset-capability.helper';
import { assertAssetClassEnabled } from './asset-class-enablement.helper';
import { stockBalance } from './asset-stock-balance.helper';
import { appendStockMovementAtomic } from './asset-stock-movement.helper';
import { quarantineExpiredLotAtomic } from './asset-stock-quarantine.helper';
import { applyStockReservation } from './asset-stock-reservation.helper';
import { withNegativeAttemptSignal } from './asset-stock-signals.helper';
import { lockStockItem, readStockItem } from './asset-stock-item.helper';
import {
  AssetStockExpiredLotQuarantineDto,
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';

/**
 * FR-009/FR-011/FR-012/FR-014: the stock ledger. Every method resolves the
 * caller's tenant and school scope for one named capability first, then works
 * only inside that scope; balances are derived, never stored.
 */
@Injectable()
export class AssetStockLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  async appendMovement(userId: string, dto: AssetStockMovementDto) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.stock.movement.append',
    );
    return appendStockMovementAtomic(this.prisma, ctx, userId, dto);
  }

  /** FR-012 lot expiry: one expired lot's on-hand moves to QUARANTINED. */
  async quarantineExpiredLot(
    userId: string,
    dto: AssetStockExpiredLotQuarantineDto,
  ) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.stock.movement.append',
    );
    return quarantineExpiredLotAtomic(this.prisma, ctx, userId, dto);
  }

  async applyReservation(userId: string, dto: AssetStockReservationDto) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.stock.reservation.manage',
    );
    // stock_negative_attempt_total: a hold or consumption refused with
    // STOCK.BALANCE.NEGATIVE is counted; release/consume carry no item id, so
    // the reservation id stands in for the (hashed) grouping key.
    return withNegativeAttemptSignal(
      'asset.stock.reservation.manage',
      dto.itemId ?? dto.reservationId ?? 'unknown',
      () => applyStockReservation(this.prisma, ctx, userId, dto),
    );
  }

  async getBalance(userId: string, itemId: string) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.stock.balance.read',
    );
    return this.prisma.$transaction(async (tx) => {
      const item = await readStockItem(tx, ctx.tenantId, ctx.scope, itemId);
      const balance = await stockBalance(
        tx,
        ctx.tenantId,
        item.organization_id,
        item.id,
      );
      return {
        item_id: item.id,
        unit: item.unit ?? '',
        on_hand: balance.on_hand.toString(),
        in_transit: balance.in_transit.toString(),
        quarantined: balance.quarantined.toString(),
        committed: balance.committed.toString(),
        available: balance.available.toString(),
      };
    });
  }

  /**
   * FR-012: classifies a stock item. A class that is not enabled is refused, so
   * medical, laboratory, food and hazardous stock cannot be registered; an item
   * never classified stays unclassified and every ledger operation refuses it.
   */
  async classifyItem(userId: string, itemId: string, classCode: string) {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.stock.item.classify',
    );
    assertAssetClassEnabled(classCode);
    return this.prisma.$transaction(async (tx) => {
      const item = await lockStockItem(tx, ctx.tenantId, ctx.scope, itemId);
      await tx.$executeRaw(Prisma.sql`
        UPDATE public.store_items
           SET asset_class_code = ${classCode}, updated_at = now()
         WHERE id = ${item.id}::uuid AND tenant_id = ${ctx.tenantId}::uuid
           AND organization_id = ${item.organization_id}::uuid
      `);
      await tx.audit_logs.create({
        data: {
          tenant_id: ctx.tenantId,
          school_id: item.organization_id,
          user_id: userId,
          action: 'UPDATE',
          resource_type: 'StoreItem',
          resource_id: item.id,
          changes: {
            event: 'asset.stock.item.classified',
            from: item.asset_class_code,
            to: classCode,
          },
          status: 'success',
        },
      });
      return { item_id: item.id, asset_class_code: classCode };
    });
  }
}
