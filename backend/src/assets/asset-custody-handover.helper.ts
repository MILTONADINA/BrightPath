import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CustodyHandoverDto } from './dto/asset-custody.dto';
import { custodyHandoverDigest } from './asset-intent-digest.helper';
import { assertAssetIdentityAvailable } from './assets-identity.helper';
import { intentReusedWithDifferentRequest } from './asset-intent-conflict.helper';
import { recordAssetModelSignal } from './asset-model-signals.helper';

/**
 * Typed stale refusal: the caller's base version or source leaf no longer holds.
 * FR-016 AC-011: every refusal emits a redacted asset_custody_conflict_total.
 */
function staleCustody(assetId: string): ConflictException {
  recordAssetModelSignal(
    'asset_custody_conflict_total',
    'asset.custody.handover',
    assetId,
  );
  return new ConflictException({
    code: 'ASSET.CUSTODY.STALE',
    message:
      'This asset changed hands while you were working. Reload to see the latest.',
  });
}

/**
 * FR-007 (BP-BLUEPRINT-0753-001): one transaction writes the whole handover.
 *   1. a replay of the intent returns the recorded handover (same digest) or
 *      refuses a changed payload (409);
 *   2. the asset must be in the source leaf at the base custody version, else
 *      ASSET.CUSTODY.STALE (409) and nothing is written;
 *   3. the asset's identity must stay unique at the destination leaf
 *      (ASSET.IDENTITY.CONFLICT, nothing written);
 *   4. the custody move is a compare-and-set on (leaf, base version), which
 *      moves custody_version by two;
 *   5. the handover row and its two legs (RELEASED at base+1 on the source,
 *      RECEIVED at base+2 on the destination) and their audit rows commit
 *      together with the move.
 * Legal ownership is not changed here (FR-008).
 */
export async function executeCustodyHandover(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  dto: CustodyHandoverDto,
) {
  const digest = custodyHandoverDigest(dto);
  return prisma.$transaction(async (tx) => {
    const prior = await tx.asset_custody_handovers.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.intent_digest !== digest) {
        throw intentReusedWithDifferentRequest('custody handover');
      }
      return { handover: prior, replayed: true };
    }

    const asset = await tx.assets.findFirst({
      where: { id: dto.assetId, tenant_id: tenantId },
      select: {
        organization_id: true,
        custody_version: true,
        asset_code: true,
        barcode: true,
        serial_number: true,
      },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    if (
      asset.organization_id !== dto.sourceOrganizationId ||
      asset.custody_version !== dto.baseCustodyVersion
    ) {
      throw staleCustody(dto.assetId);
    }
    // FR-004: identity is unique per school leaf, so arriving at the
    // destination must not collide with an asset that already holds the same
    // asset code, barcode or serial number there.
    await assertAssetIdentityAvailable(
      tx,
      tenantId,
      dto.destinationOrganizationId,
      asset,
      dto.assetId,
    );

    const base = dto.baseCustodyVersion;
    const { count } = await tx.assets.updateMany({
      where: {
        id: dto.assetId,
        tenant_id: tenantId,
        organization_id: dto.sourceOrganizationId,
        custody_version: base,
      },
      data: {
        organization_id: dto.destinationOrganizationId,
        custody_version: base + 2,
        assigned_to: null,
        updated_at: new Date(),
      },
    });
    if (count !== 1) throw staleCustody(dto.assetId);

    const handover = await tx.asset_custody_handovers.create({
      data: {
        tenant_id: tenantId,
        asset_id: dto.assetId,
        intent_id: dto.intent_id,
        intent_digest: digest,
        base_custody_version: base,
        source_organization_id: dto.sourceOrganizationId,
        destination_organization_id: dto.destinationOrganizationId,
        receiver_ref: dto.receiverRef ?? null,
        reservation_ref: dto.reservationId ?? null,
        created_by: actorId,
      },
    });
    for (const leg of [
      {
        version_no: base + 1,
        event_type: 'RELEASED',
        organization_id: dto.sourceOrganizationId,
        event: 'asset.custody.released',
      },
      {
        version_no: base + 2,
        event_type: 'RECEIVED',
        organization_id: dto.destinationOrganizationId,
        event: 'asset.custody.received',
      },
    ] as const) {
      await tx.asset_custody_events.create({
        data: {
          tenant_id: tenantId,
          asset_id: dto.assetId,
          version_no: leg.version_no,
          event_type: leg.event_type,
          handover_id: handover.id,
          organization_id: leg.organization_id,
          created_by: actorId,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: actorId,
          action: 'UPDATE',
          resource_type: 'Asset',
          resource_id: dto.assetId,
          changes: {
            event: leg.event,
            handover_id: handover.id,
            version_no: leg.version_no,
          },
          status: 'success',
        },
      });
    }
    return { handover, replayed: false };
  });
}
