import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssetCategoriesService } from './asset-categories.service';

interface FindAllOptions {
  userId: string;
  categoryId?: string;
  status?: string;
  assignedTo?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// Read paths + stats aggregator extracted from AssetsService for Q-10.
// All three methods resolve the tenant via the categories sub-service
// (which holds the user→tenant lookup helper) and only read from the
// assets / asset_categories tables.

@Injectable()
export class AssetsReadsService {
  constructor(
    private prisma: PrismaService,
    private readonly categories: AssetCategoriesService,
  ) {}

  async findAll(options: FindAllOptions) {
    const tenantId = await this.categories.getUserTenant(options.userId);
    const {
      categoryId,
      status,
      assignedTo,
      search,
      page = 1,
      limit = 20,
    } = options;

    const where: Prisma.assetsWhereInput = { tenant_id: tenantId };
    if (categoryId) where.asset_category_id = categoryId;
    if (status) where.status = status;
    if (assignedTo) where.assigned_to = assignedTo;
    if (search) {
      where.OR = [
        { asset_name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { serial_number: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [assets, total] = await Promise.all([
      this.prisma.assets.findMany({
        where,
        include: { asset_categories: true },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { asset_name: 'asc' },
      }),
      this.prisma.assets.count({ where }),
    ]);

    return {
      data: assets,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findOne(id: string, userId: string) {
    const tenantId = await this.categories.getUserTenant(userId);
    const asset = await this.prisma.assets.findFirst({
      where: { id, tenant_id: tenantId },
      include: { asset_categories: true },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    return asset;
  }

  async getStats(userId: string) {
    const tenantId = await this.categories.getUserTenant(userId);
    const [total, available, assigned, maintenance, retired] =
      await Promise.all([
        this.prisma.assets.count({ where: { tenant_id: tenantId } }),
        this.prisma.assets.count({
          where: { tenant_id: tenantId, status: 'available' },
        }),
        this.prisma.assets.count({
          where: { tenant_id: tenantId, status: 'assigned' },
        }),
        this.prisma.assets.count({
          where: { tenant_id: tenantId, status: 'maintenance' },
        }),
        this.prisma.assets.count({
          where: { tenant_id: tenantId, status: 'retired' },
        }),
      ]);

    const byCategory = await this.prisma.assets.groupBy({
      by: ['asset_category_id'],
      where: { tenant_id: tenantId },
      _count: true,
    });

    const categoryNames = await this.prisma.asset_categories.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, category_name: true },
      take: 200,
    });

    const categoriesWithCounts = byCategory.map((item) => {
      const category = categoryNames.find(
        (cat) => cat.id === item.asset_category_id,
      );
      return {
        categoryId: item.asset_category_id,
        categoryName: category?.category_name || 'Unknown',
        count: item._count,
      };
    });

    return {
      total,
      available,
      assigned,
      maintenance,
      retired,
      byCategory: categoriesWithCounts,
    };
  }
}
