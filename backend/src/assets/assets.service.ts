import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import {
  assignScopedAsset,
  createScopedAsset,
  removeScopedAsset,
  transferScopedAssets,
  unassignScopedAsset,
  updateScopedAsset,
} from './assets-write.helper';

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
  getCategoryPolicyStatus(id: string, userId: string) {
    return this.categories.getCategoryPolicyStatus(id, userId);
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
    return createScopedAsset(this.prisma, this.categories, data, userId);
  }

  async update(id: string, data: Prisma.assetsUpdateInput, userId: string) {
    return updateScopedAsset(
      this.prisma,
      this.categories,
      this.reads,
      id,
      data,
      userId,
    );
  }

  async remove(id: string, userId: string) {
    return removeScopedAsset(
      this.prisma,
      this.categories,
      this.reads,
      id,
      userId,
    );
  }

  // ========== ASSET ASSIGNMENTS ==========
  async assignAsset(
    assetId: string,
    data: { assigned_to: string; notes?: string },
    userId: string,
  ) {
    return assignScopedAsset(
      this.prisma,
      this.categories,
      this.reads,
      assetId,
      data,
      userId,
    );
  }

  async unassignAsset(assetId: string, userId: string) {
    return unassignScopedAsset(
      this.prisma,
      this.categories,
      this.reads,
      assetId,
      userId,
    );
  }

  async transferAssets(
    transfers: Array<{
      asset_id: string;
      to_user: string;
      to_location?: string;
    }>,
    userId: string,
  ) {
    return transferScopedAssets(
      this.prisma,
      this.categories,
      transfers,
      userId,
    );
  }
}
