import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';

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
    await this.findOne(id, userId);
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
    await this.findOne(assetId, userId);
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
      const results: Awaited<ReturnType<typeof tx.assets.update>>[] = [];
      for (const transfer of transfers) {
        const asset = await tx.assets.findFirst({
          where: { id: transfer.asset_id, tenant_id: tenantId },
        });
        if (!asset)
          throw new NotFoundException(`Asset ${transfer.asset_id} not found`);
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
