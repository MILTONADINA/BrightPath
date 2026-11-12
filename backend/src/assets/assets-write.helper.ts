import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertActorScopedToOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { AssetCategoriesService } from './asset-categories.service';
import {
  assignAssetCas,
  unassignAssetCas,
} from './assets-assignment-cas.helper';
import {
  assertAssetFksInTenant,
  assertAndResolveAssetFks,
} from './asset-fk-guard';
import { ASSET_ADMIN_ROLES } from './assets-policy.roles';
import { AssetsReadsService } from './assets-reads.service';
import { executeAssetTransfers } from './assets-transfer-execution.helper';
import { withAssetIdentityGuard } from './assets-identity.helper';
import { assertCategoryOperable } from './asset-category-policy.helper';
import { DomainException, ErrorCode } from '../common/errors';
import { recordRegistrationAcquisition } from './asset-acquisition.helper';
import { recordOpeningCondition } from './asset-condition.helper';

export async function createScopedAsset(
  prisma: PrismaService,
  categories: AssetCategoriesService,
  data: Prisma.assetsCreateInput,
  userId: string,
) {
  const tenantId = await categories.getUserTenant(userId);
  const assetData = data as Record<string, unknown>;
  const purchasePrice =
    (assetData.purchase_price as number | undefined) ??
    (assetData.purchase_cost as number | undefined);
  const condition =
    (assetData.condition as string | undefined) ??
    (assetData.condition_rating as string | undefined) ??
    'good';
  const fks = await assertAndResolveAssetFks(prisma, tenantId, userId, {
    asset_category_id: assetData.asset_category_id as string | undefined,
    organization_id: assetData.organization_id as string | undefined,
  });
  await assertActorScopedToOrganization(
    prisma,
    tenantId,
    userId,
    fks.organization_id,
    ASSET_ADMIN_ROLES,
    'that asset school',
  );
  // FR-001 + FR-003 (BP-BLUEPRINT-0749/0750-001): an asset is registered only
  // under an enabled class with a complete, in-window category policy.
  await assertCategoryOperable(
    prisma,
    tenantId,
    fks.asset_category_id,
    fks.organization_id,
  );
  return withAssetIdentityGuard(
    prisma,
    tenantId,
    fks.organization_id,
    {
      barcode: assetData.barcode as string | undefined,
      serial_number: data.serial_number,
    },
    () =>
      prisma.$transaction(async (tx) => {
        const asset = await tx.assets.create({
          data: {
            asset_name: data.asset_name,
            description: data.description,
            asset_code:
              data.asset_code ||
              `AST-${Date.now().toString(36)}-${globalThis.crypto.randomUUID().slice(0, 6)}`,
            serial_number: data.serial_number,
            barcode: assetData.barcode as string | undefined,
            manufacturer: data.manufacturer,
            model: data.model,
            purchase_date: data.purchase_date,
            purchase_price: purchasePrice,
            purchase_currency:
              (assetData.purchase_currency as string | undefined) ?? null,
            supplier: (assetData.supplier as string | undefined) ?? undefined,
            location: data.location,
            status: data.status || 'available',
            condition,
            asset_category_id: fks.asset_category_id,
            organization_id: fks.organization_id,
            // FR-008: the registering leaf is the legal owner; custody moves later never do.
            legal_owner_organization_id: fks.organization_id,
            tenant_id: tenantId,
          },
        });
        // FR-004 (BP-BLUEPRINT-0751-001): the identity is bound to its
        // acquisition record and its OPENING condition/location version in the
        // same transaction, so no asset exists without either.
        await recordRegistrationAcquisition(tx, {
          tenantId,
          organizationId: fks.organization_id,
          assetId: asset.id,
          actorId: userId,
          purchaseDate: asset.purchase_date,
          purchasePrice: asset.purchase_price,
          purchaseCurrency: asset.purchase_currency,
          supplier: asset.supplier,
          warrantyExpiry: asset.warranty_expiry,
        });
        await recordOpeningCondition(tx, {
          tenantId,
          organizationId: fks.organization_id,
          assetId: asset.id,
          actorId: userId,
          condition: asset.condition,
          location: asset.location,
        });
        return asset;
      }),
  );
}

export async function updateScopedAsset(
  prisma: PrismaService,
  categories: AssetCategoriesService,
  reads: AssetsReadsService,
  id: string,
  data: Prisma.assetsUpdateInput,
  userId: string,
) {
  const tenantId = await categories.getUserTenant(userId);
  const existing = await reads.findOneForCapability(
    id,
    userId,
    ASSET_ADMIN_ROLES,
  );
  const fk = data as Record<string, unknown>;
  assertNoInPlaceConditionWrite(fk);
  await assertAssetFksInTenant(prisma, tenantId, {
    asset_category_id: fk.asset_category_id as string | undefined,
    organization_id: fk.organization_id as string | undefined,
  });
  if (fk.organization_id !== undefined) {
    await assertActorScopedToOrganization(
      prisma,
      tenantId,
      userId,
      fk.organization_id as string | null,
      ASSET_ADMIN_ROLES,
      'that destination asset school',
    );
  }
  return withAssetIdentityGuard(
    prisma,
    tenantId,
    existing.organization_id,
    {
      asset_code: fk.asset_code as string | undefined,
      barcode: fk.barcode as string | undefined,
      serial_number: fk.serial_number as string | undefined,
    },
    () =>
      prisma.assets.update({
        where: {
          id,
          tenant_id: tenantId,
          organization_id: existing.organization_id,
        },
        data: { ...withoutDerivedAssetFields(data), updated_at: new Date() },
      }),
    existing.id,
  );
}

/**
 * FR-005 (BP-BLUEPRINT-0751-001): carrying value and evidence are never client
 * writable. The DTOs already refuse these keys (forbidNonWhitelisted); this
 * strips them again at the persistence boundary so no other caller can write
 * `current_value` or `photo_url` through the generic update spread.
 */
/**
 * FR-004 (BP-BLUEPRINT-0751-001): condition and location change only by
 * appending a version (asset-condition.helper.ts). UpdateAssetDto already
 * refuses both keys; this refuses them again at the persistence boundary so no
 * other caller of the generic update can overwrite them in place.
 */
export function assertNoInPlaceConditionWrite(
  data: Record<string, unknown>,
): void {
  if (data.condition !== undefined || data.location !== undefined) {
    throw new DomainException(
      ErrorCode.ASSET_CONDITION_APPEND_ONLY,
      'Condition and location change only through POST /assets/:id/condition-events.',
    );
  }
}

export function withoutDerivedAssetFields(
  data: Prisma.assetsUpdateInput,
): Prisma.assetsUpdateInput {
  const { current_value: _value, photo_url: _photo, ...writable } = data;
  return writable;
}

export async function removeScopedAsset(
  prisma: PrismaService,
  categories: AssetCategoriesService,
  reads: AssetsReadsService,
  id: string,
  userId: string,
) {
  const tenantId = await categories.getUserTenant(userId);
  const existing = await reads.findOneForCapability(
    id,
    userId,
    ASSET_ADMIN_ROLES,
  );
  try {
    return await prisma.assets.deleteMany({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: existing.organization_id,
      },
    });
  } catch (err) {
    // FR-004/FR-017: acquisition, condition and custody records are retained
    // (ON DELETE RESTRICT); an asset with history is never hard-deleted.
    if (isForeignKeyViolation(err)) {
      throw new DomainException(
        ErrorCode.ASSET_HISTORY_RETAINED,
        'This asset has recorded history and cannot be deleted.',
      );
    }
    throw err;
  }
}

function isForeignKeyViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    err.code === 'P2003'
  );
}

export async function assignScopedAsset(
  prisma: PrismaService,
  categories: AssetCategoriesService,
  reads: AssetsReadsService,
  assetId: string,
  data: { assigned_to: string; notes?: string },
  userId: string,
) {
  const tenantId = await categories.getUserTenant(userId);
  const asset = await reads.findOneForCapability(
    assetId,
    userId,
    ASSET_ADMIN_ROLES,
  );
  await assertAssetFksInTenant(
    prisma,
    tenantId,
    { assigned_to: data.assigned_to },
    asset.organization_id,
  );
  return assignAssetCas(prisma, tenantId, assetId, asset, data.assigned_to);
}

export async function unassignScopedAsset(
  prisma: PrismaService,
  categories: AssetCategoriesService,
  reads: AssetsReadsService,
  assetId: string,
  userId: string,
) {
  const tenantId = await categories.getUserTenant(userId);
  const asset = await reads.findOneForCapability(
    assetId,
    userId,
    ASSET_ADMIN_ROLES,
  );
  return unassignAssetCas(prisma, tenantId, assetId, asset);
}

export async function transferScopedAssets(
  prisma: PrismaService,
  categories: AssetCategoriesService,
  transfers: Array<{ asset_id: string; to_user: string; to_location?: string }>,
  userId: string,
) {
  const tenantId = await categories.getUserTenant(userId);
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    ASSET_ADMIN_ROLES,
  );
  return executeAssetTransfers(
    prisma,
    tenantId,
    transfers,
    scope.tenantWide ? null : scope.organizationIds,
  );
}
