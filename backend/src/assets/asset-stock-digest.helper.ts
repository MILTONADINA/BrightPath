import { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  AssetStockCorrectionDto,
  AssetStockCountDto,
  AssetStockMovementDto,
  AssetStockReservationDto,
} from './dto/asset-stock-ledger.dto';

/** '3' and '3.0' are the same quantity, so they bind the same request. */
const exact = (value: string | undefined): string | null =>
  value === undefined ? null : new Prisma.Decimal(value).toString();

/**
 * Digests that bind a replayed intent_id to its exact request (FR-009/FR-010),
 * each in its own namespace so two operations never share an identity domain.
 */
export function stockMovementDigest(dto: AssetStockMovementDto): string {
  return idempotencyFingerprint('asset.stock.movement', {
    itemId: dto.itemId,
    type: dto.type,
    quantity: exact(dto.quantity),
    unit: dto.unit,
    bucket: dto.bucket ?? 'ON_HAND',
    lot: dto.lot ?? null,
    serial: dto.serial ?? null,
    expiry: dto.expiry ?? null,
    source: dto.source ?? null,
    destination: dto.destination ?? null,
    reason: dto.reason,
  });
}

export function stockReservationDigest(dto: AssetStockReservationDto): string {
  return idempotencyFingerprint('asset.stock.reservation', {
    action: dto.action,
    itemId: dto.itemId ?? null,
    quantity: exact(dto.quantity),
    unit: dto.unit ?? null,
    reason: dto.reason ?? null,
    reservationId: dto.reservationId ?? null,
    expectedStateVersion: dto.expectedStateVersion ?? null,
  });
}

export function stockCountDigest(dto: AssetStockCountDto): string {
  return idempotencyFingerprint('asset.stock.count', {
    itemId: dto.itemId,
    countedQuantity: exact(dto.countedQuantity),
    unit: dto.unit,
  });
}

export function stockCorrectionDigest(
  varianceId: string,
  dto: AssetStockCorrectionDto,
): string {
  return idempotencyFingerprint('asset.stock.correction', {
    varianceId,
    reason: dto.reason,
  });
}
