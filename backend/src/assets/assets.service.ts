import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import {
  assertAssetFksInTenant,
  assertAndResolveAssetFks,
} from './asset-fk-guard';
import { executeAssetTransfers } from './assets-transfer-execution.helper';
import {
  assignAssetCas,
  unassignAssetCas,
} from './assets-assignment-cas.helper';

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

    // R21-01: validate supplied FKs are in-tenant + resolve required org FK.
    const fks = await assertAndResolveAssetFks(this.prisma, tenantId, userId, {
      asset_category_id: categoryId,
      organization_id: orgId,
    });

    return this.prisma.assets.create({
      data: {
        asset_name: data.asset_name,
        description: data.description,
        asset_code:
          data.asset_code ||
          `AST-${Date.now().toString(36)}-${globalThis.crypto.randomUUID().slice(0, 6)}`,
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
        asset_category_id: fks.asset_category_id,
        organization_id: fks.organization_id,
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
    const asset = await this.findOne(assetId, userId);
    // R21-01: validate the client-supplied staff id is in-tenant before the
    // asset FK points at it (mirrors the asset-id check transferAssets already
    // does for its rows).
    await assertAssetFksInTenant(this.prisma, tenantId, {
      assigned_to: data.assigned_to,
    });
    return assignAssetCas(
      this.prisma,
      tenantId,
      assetId,
      asset,
      data.assigned_to,
    );
  }

  async unassignAsset(assetId: string, userId: string) {
    const tenantId = await this.categories.getUserTenant(userId);
    const asset = await this.findOne(assetId, userId);
    return unassignAssetCas(this.prisma, tenantId, assetId, asset);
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
    return executeAssetTransfers(this.prisma, tenantId, transfers);
  }
}
