import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { CustodyHandoverDto } from './dto/asset-custody.dto';
import { OwnershipRequestDto } from './dto/asset-ownership.dto';

/**
 * Binds a replayed intent_id to its exact payload (FR-010 pattern) using the
 * shared canonical fingerprint, in a namespace per operation so two operations
 * never share an identity domain.
 */
export function custodyHandoverDigest(dto: CustodyHandoverDto): string {
  return idempotencyFingerprint('asset.custody.handover', {
    assetId: dto.assetId,
    baseCustodyVersion: dto.baseCustodyVersion,
    sourceOrganizationId: dto.sourceOrganizationId,
    destinationOrganizationId: dto.destinationOrganizationId,
    receiverRef: dto.receiverRef ?? null,
    reservationId: dto.reservationId ?? null,
  });
}

export function ownershipRequestDigest(dto: OwnershipRequestDto): string {
  return idempotencyFingerprint('asset.ownership.request', {
    assetId: dto.assetId,
    toOrganizationId: dto.toOrganizationId,
    reason: dto.reason ?? null,
  });
}
