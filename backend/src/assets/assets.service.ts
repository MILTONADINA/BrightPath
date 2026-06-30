import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import { assertAssetFksInTenant } from './asset-fk-guard';
import {
  loadTransferValidationMaps,
  requireTransferAsset,
  requireTransferStaff,
} from './assets-transfer-batch.helper';

interface FindAllOptions {
  userId: string;
  categoryId?: string;
  status?: string;
  assignedTo?: string;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AssetsService {
  constructor(
    private prisma: PrismaService,
    private readonly categories: AssetCategoriesService,
    private readonly reads: AssetsReadsService,
  ) {}

  // ---- delegate: categories ----
  getCategories(userId: string) {
    return this.categories.getCategories(userId);
  }
  createCategory(data: Prisma.asset_categoriesCreateInput, userId: string) {
    return this.categories.createCategory(data, userId);
  }
  updateCategory(
    id: string,
    data: Prisma.asset_categoriesUpdateInput,
    userId: string,
  ) {
    return this.categories.updateCategory(id, data, userId);
  }
  deleteCategory(id: string, userId: string) {
    return this.categories.deleteCategory(id, userId);
  }

  // ---- delegate: reads + stats ----
  findAll(options: FindAllOptions) {
    return this.reads.findAll(options);
  }
  findOne(id: string, userId: string) {
    return this.reads.findOne(id, userId);
  }
  getStats(userId: string) {
    return this.reads.getStats(userId);
  }

  // ---- assets (writes + assignments) ----
  async create(data: Prisma.assetsCreateInput, userId: string) {
    const tenantId = await this.categories.getUserTenant(userId);
    const assetData = data as Record<string, unknown>;
    const purchasePrice =
      (assetData.purchase_price as number | undefined) ??
      (assetData.purchase_cost as number | undefined);
    const condition =
      (assetData.condition as string | undefined) ??
      (assetData.condition_rating as string | undefined) ??
      'good';
    const categoryId = assetData.asset_category_id as string | undefined;
    const orgId = assetData.organization_id as string | undefined;

    // R21-01: never trust a client FK — validate the supplied asset_category_id
    // / organization_id belong to the caller's tenant before the asset row
    // references them (the asset_categories include-join on read would otherwise
    // leak the foreign tenant's category label).
    await assertAssetFksInTenant(this.prisma, tenantId, {
      asset_category_id: categoryId,
      organization_id: orgId,
    });

    return this.prisma.assets.create({
      data: {
        asset_name: data.asset_name,
        description: data.description,
        asset_code: data.asset_code || `AST-${Date.now()}`,
        serial_number: data.serial_number,
        manufacturer: data.manufacturer,
        model: data.model,
        purchase_date: data.purchase_date,
        purchase_price: purchasePrice,
        current_value: data.current_value,
        supplier: (assetData.supplier as string | undefined) ?? undefined,
        location: data.location,
        status: data.status || 'available',
        condition: condition,
        asset_category_id: categoryId ?? '00000000-0000-0000-0000-000000000000',
        organization_id: orgId ?? '00000000-0000-0000-0000-000000000000',
        tenant_id: tenantId,
      },
    });
  }

  async update(id: string, data: Prisma.assetsUpdateInput, userId: string) {
    const tenantId = await this.categories.getUserTenant(userId);
    await this.findOne(id, userId);
    // R21-01: the update DTO now accepts asset_category_id / organization_id —
    // validate any supplied FK is in the caller's tenant before the asset row
    // references it, else a tenant-A admin could repoint at a foreign category.
    const fk = data as Record<string, unknown>;
    await assertAssetFksInTenant(this.prisma, tenantId, {
      asset_category_id: fk.asset_category_id as string | undefined,
      organization_id: fk.organization_id as string | undefined,
    });
    return this.prisma.assets.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async remove(id: string, userId: string) {
    const tenantId = await this.categories.getUserTenant(userId);
    await this.findOne(id, userId);
    return this.prisma.assets.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  // ========== ASSET ASSIGNMENTS ==========
  async assignAsset(
    assetId: string,
    data: { assigned_to: string; notes?: string },
    userId: string,
  ) {
    const tenantId = await this.categories.getUserTenant(userId);
    await this.findOne(assetId, userId);
    // R21-01: validate the client-supplied staff id is in-tenant before the
    // asset FK points at it (mirrors the asset-id check transferAssets already
    // does for its rows).
    await assertAssetFksInTenant(this.prisma, tenantId, {
      assigned_to: data.assigned_to,
    });
    return this.prisma.assets.update({
      where: { id: assetId },
      data: {
        assigned_to: data.assigned_to,
        status: 'assigned',
        updated_at: new Date(),
      },
    });
  }

  async unassignAsset(assetId: string, userId: string) {
    await this.findOne(assetId, userId);
    return this.prisma.assets.update({
      where: { id: assetId },
      data: { assigned_to: null, status: 'available', updated_at: new Date() },
    });
  }

  async transferAssets(
    transfers: Array<{
      asset_id: string;
      to_user: string;
      to_location?: string;
    }>,
    userId: string,
  ) {
    const tenantId = await this.categories.getUserTenant(userId);
    return this.prisma.$transaction(async (tx) => {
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
}
