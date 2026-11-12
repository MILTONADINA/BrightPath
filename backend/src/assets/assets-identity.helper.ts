import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AssetIdentityInput {
  asset_code?: string | null;
  barcode?: string | null;
  serial_number?: string | null;
}

/** The single delegate method the identity check needs (typed mocks, no casts). */
export interface IdentityClient {
  assets: Pick<PrismaService['assets'], 'findFirst'>;
}

/**
 * FR-004 (BP-BLUEPRINT-0751-001): an asset's identity is unique within one
 * school leaf, not across the tenant. A clash is refused with
 * ASSET.IDENTITY.CONFLICT naming the asset that already holds the value; the
 * existing asset is never merged, overwritten or re-pointed. Tenant and leaf
 * predicates are explicit because Prisma (service_role) bypasses RLS.
 */
export async function assertAssetIdentityAvailable(
  prisma: IdentityClient,
  tenantId: string,
  organizationId: string,
  identity: AssetIdentityInput,
  exceptAssetId?: string,
): Promise<void> {
  const clauses: Array<{ label: string; where: Prisma.assetsWhereInput }> = [];
  if (identity.asset_code)
    clauses.push({
      label: 'asset code',
      where: { asset_code: identity.asset_code },
    });
  if (identity.barcode)
    clauses.push({ label: 'barcode', where: { barcode: identity.barcode } });
  if (identity.serial_number)
    clauses.push({
      label: 'serial number',
      where: { serial_number: identity.serial_number },
    });

  for (const { label, where } of clauses) {
    const clash = await prisma.assets.findFirst({
      where: {
        ...where,
        tenant_id: tenantId,
        organization_id: organizationId,
        ...(exceptAssetId ? { id: { not: exceptAssetId } } : {}),
      },
      select: { id: true },
    });
    if (clash) {
      throw new ConflictException({
        code: 'ASSET.IDENTITY.CONFLICT',
        message: `${label} is already registered to asset ${clash.id} in this school`,
        existing_asset_id: clash.id,
      });
    }
  }
}

/** A concurrent insert that lost the unique race surfaces as Prisma P2002. */
export function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    err.code === 'P2002'
  );
}

/**
 * Runs the identity check before a create/update write. If the write loses a
 * concurrent unique race (P2002), the identity is re-read so the caller gets
 * the named ASSET.IDENTITY.CONFLICT rather than an opaque 500.
 */
export async function withAssetIdentityGuard<T>(
  prisma: IdentityClient,
  tenantId: string,
  organizationId: string,
  identity: AssetIdentityInput,
  write: () => Promise<T>,
  exceptAssetId?: string,
): Promise<T> {
  await assertAssetIdentityAvailable(
    prisma,
    tenantId,
    organizationId,
    identity,
    exceptAssetId,
  );
  try {
    return await write();
  } catch (err) {
    if (isUniqueViolation(err)) {
      await assertAssetIdentityAvailable(
        prisma,
        tenantId,
        organizationId,
        identity,
        exceptAssetId,
      );
    }
    throw err;
  }
}
