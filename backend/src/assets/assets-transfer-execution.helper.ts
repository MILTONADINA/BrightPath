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
) {
  return prisma.$transaction(async (tx) => {
    // R73-17: batch the per-transfer validation lookups. The previous loop
    // issued two findFirst per transfer (up to ~200 round trips for a 100-row
    // batch). One tenant-scoped findMany per table builds the lookup Maps;
    // the in-loop guards preserve identical fail-closed semantics (a missing
    // asset / foreign-tenant staff still 404s before any write, in source
    // order: asset then staff).
    const maps = await loadTransferValidationMaps(tx, tenantId, transfers);
    const results: Awaited<ReturnType<typeof tx.assets.update>>[] = [];
    for (const transfer of transfers) {
      const asset = requireTransferAsset(maps, transfer.asset_id);
      // R21-01: validate the recipient staff id is in-tenant before the
      // asset's assigned_to FK points at it (asset_id was already checked
      // above; to_user was not).
      requireTransferStaff(maps, transfer.to_user);
      const updated = await tx.assets.update({
        where: { id: transfer.asset_id },
        data: {
          assigned_to: transfer.to_user,
          location: transfer.to_location || asset.location,
          status: 'assigned',
          updated_at: new Date(),
        },
      });
      results.push(updated);
    }
    return results;
  });
}
