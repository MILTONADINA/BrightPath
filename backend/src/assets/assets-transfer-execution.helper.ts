import { BadRequestException, ConflictException } from '@nestjs/common';
import type { assets } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssetTransferRow,
  loadTransferValidationMaps,
  requireTransferAsset,
  requireTransferStaff,
} from './assets-transfer-batch.helper';

export function executeAssetTransfers(
  prisma: PrismaService,
  tenantId: string,
  transfers: AssetTransferRow[],
  organizationIds: readonly string[] | null = null,
) {
  return prisma.$transaction(async (tx) => {
    // Repeating one asset in a batch previously returned two apparent successes
    // even though only the last recipient kept it. Reject before any write.
    if (
      new Set(transfers.map((row) => row.asset_id)).size !== transfers.length
    ) {
      throw new BadRequestException(
        'Each asset may appear only once in a transfer batch',
      );
    }

    // R73-17: batch the per-transfer validation lookups. The previous loop
    // issued two findFirst per transfer (up to ~200 round trips for a 100-row
    // batch). One tenant-scoped findMany per table builds the lookup Maps;
    // the in-loop guards preserve identical fail-closed semantics (a missing
    // asset / foreign-tenant staff still 404s before any write, in source
    // order: asset then staff).
    const maps = await loadTransferValidationMaps(
      tx,
      tenantId,
      transfers,
      organizationIds,
    );
    const results: assets[] = [];
    for (const transfer of transfers) {
      const asset = requireTransferAsset(maps, transfer.asset_id);
      // R21-01: validate the recipient staff id is in-tenant before the
      // asset's assigned_to FK points at it (asset_id was already checked
      // above; to_user was not).
      requireTransferStaff(maps, transfer.to_user, asset.organization_id);
      // Compare against the assignee seen by the batch read. Without this CAS,
      // two admins can both receive 200 while the last transfer silently wins.
      const { count } = await tx.assets.updateMany({
        where: {
          id: transfer.asset_id,
          tenant_id: tenantId,
          assigned_to: asset.assigned_to,
          location: asset.location,
          status: asset.status,
          organization_id: asset.organization_id,
        },
        data: {
          assigned_to: transfer.to_user,
          location: transfer.to_location || asset.location,
          status: 'assigned',
          updated_at: new Date(),
        },
      });
      if (count !== 1) {
        throw new ConflictException(
          `Asset ${transfer.asset_id} changed concurrently`,
        );
      }
      const updated = await tx.assets.findFirst({
        where: { id: transfer.asset_id, tenant_id: tenantId },
      });
      if (!updated) {
        throw new ConflictException(
          `Asset ${transfer.asset_id} changed concurrently`,
        );
      }
      results.push(updated);
    }
    return results;
  });
}
