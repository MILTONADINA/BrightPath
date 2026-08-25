import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * R73-17: batched validation lookups for AssetsService.transferAssets.
 *
 * The original loop issued two findFirst per transfer (asset + recipient
 * staff), i.e. up to ~200 round trips for a 100-row batch. This helper resolves
 * each table in ONE tenant-scoped findMany and returns Maps for in-memory
 * validation in the loop — identical fail-closed semantics are enforced by the
 * caller (a missing asset / foreign-tenant staff still 404s before any write,
 * in source order: asset then staff).
 *
 * Lives in its own file so AssetsService stays under the backend god-file
 * line limit (mirrors asset-fk-guard).
 */
export interface AssetTransferRow {
  asset_id: string;
  to_user: string;
  to_location?: string;
}

interface AssetLookupRow {
  id: string;
  location: string | null;
  assigned_to: string | null;
  status: string | null;
  organization_id: string;
}

export interface TransferValidationMaps {
  assetById: Map<string, AssetLookupRow>;
  staffById: Map<string, { id: string; organization_id: string }>;
}

/**
 * Batch-resolve the assets and recipient staff referenced by `transfers` within
 * the caller's tenant. Returns Maps keyed by id for O(1) in-loop validation.
 */
export async function loadTransferValidationMaps(
  tx: Prisma.TransactionClient,
  tenantId: string,
  transfers: readonly AssetTransferRow[],
  organizationIds: readonly string[] | null = null,
): Promise<TransferValidationMaps> {
  const assetIds = [...new Set(transfers.map((t) => t.asset_id))];
  const staffIds = [...new Set(transfers.map((t) => t.to_user))];
  const [assetRows, staffRows] = await Promise.all([
    tx.assets.findMany({
      // prisma-scan-allow-unbounded: bounded by the caller's transfers[]
      // payload (DTO-capped); one tenant-scoped fetch replaces the N per-row
      // findFirst.
      where: {
        id: { in: assetIds },
        tenant_id: tenantId,
        ...(organizationIds
          ? { organization_id: { in: [...organizationIds] } }
          : {}),
      },
    }),
    tx.staff.findMany({
      // prisma-scan-allow-unbounded: bounded by the caller's transfers[]
      // payload (DTO-capped); one tenant-scoped fetch replaces the N per-row
      // findFirst.
      where: { id: { in: staffIds }, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    }),
  ]);
  return {
    assetById: new Map(
      assetRows.map((a) => [
        a.id,
        {
          id: a.id,
          location: a.location,
          assigned_to: a.assigned_to ?? null,
          status: a.status ?? null,
          organization_id: a.organization_id,
        },
      ]),
    ),
    staffById: new Map(staffRows.map((s) => [s.id, s])),
  };
}

/** Throw 404 if the asset id is not in the resolved tenant-scoped map. */
export function requireTransferAsset(
  maps: TransferValidationMaps,
  assetId: string,
): AssetLookupRow {
  const asset = maps.assetById.get(assetId);
  if (!asset) throw new NotFoundException(`Asset ${assetId} not found`);
  return asset;
}

/** Throw 404 if the recipient staff id is not in the resolved tenant map. */
export function requireTransferStaff(
  maps: TransferValidationMaps,
  toUser: string,
  organizationId: string,
): void {
  if (
    !organizationId ||
    maps.staffById.get(toUser)?.organization_id !== organizationId
  ) {
    throw new NotFoundException(`Staff member ${toUser} not found`);
  }
}
