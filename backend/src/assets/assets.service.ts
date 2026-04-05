import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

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
  constructor(private prisma: PrismaService) {}

  // ========== HELPER METHODS ==========
  private async getUserTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException('User tenant not found');
    }

    return user.tenant_id;
  }

  // ========== ASSET CATEGORIES ==========
  async getCategories(userId: string) {
    const tenantId = await this.getUserTenant(userId);

    return this.prisma.asset_categories.findMany({
      where: { tenant_id: tenantId },
      orderBy: { category_name: 'asc' },
      take: 200,
    });
  }

  async createCategory(
    data: Prisma.asset_categoriesCreateInput,
    userId: string,
  ) {
    const tenantId = await this.getUserTenant(userId);

    return this.prisma.asset_categories.create({
      data: {
        category_name: data.category_name,
        description: data.description,
        tenant_id: tenantId,
      },
    });
  }

  async updateCategory(
    id: string,
    data: Prisma.asset_categoriesUpdateInput,
    userId: string,
  ) {
    const tenantId = await this.getUserTenant(userId);

    const category = await this.prisma.asset_categories.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!category) {
      throw new NotFoundException('Asset category not found');
    }

    return this.prisma.asset_categories.update({
      where: { id },
      data,
    });
  }

  async deleteCategory(id: string, userId: string) {
    const tenantId = await this.getUserTenant(userId);

    const category = await this.prisma.asset_categories.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!category) {
      throw new NotFoundException('Asset category not found');
    }

    // Check if category is in use
    const assetsCount = await this.prisma.assets.count({
      where: { asset_category_id: id },
    });

    if (assetsCount > 0) {
      throw new BadRequestException(
        'Cannot delete category that has assets assigned to it',
      );
    }

    return this.prisma.asset_categories.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== ASSETS ==========
  async findAll(options: FindAllOptions) {
    const tenantId = await this.getUserTenant(options.userId);
    const {
      categoryId,
      status,
      assignedTo,
      search,
      page = 1,
      limit = 20,
    } = options;

    const where: Prisma.assetsWhereInput = {
      tenant_id: tenantId,
    };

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
        include: {
          asset_categories: true,
          // Note: assigned_to_user relation may need to be added to schema
        },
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
    const tenantId = await this.getUserTenant(userId);

    const asset = await this.prisma.assets.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        asset_categories: true,
      },
    });

    if (!asset) {
      throw new NotFoundException('Asset not found');
    }

    return asset;
  }

  async create(data: Prisma.assetsCreateInput, userId: string) {
    const tenantId = await this.getUserTenant(userId);

    // Extract fields with fallback names for API compatibility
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
    await this.findOne(id, userId); // Verify ownership

    return this.prisma.assets.update({
      where: { id },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, userId: string) {
    const tenantId = await this.getUserTenant(userId);
    await this.findOne(id, userId); // Verify ownership

    return this.prisma.assets.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== ASSET ASSIGNMENTS ==========
  async assignAsset(
    assetId: string,
    data: { assigned_to: string; notes?: string },
    userId: string,
  ) {
    await this.findOne(assetId, userId); // Verify ownership

    return this.prisma.assets.update({
      where: { id: assetId },
      data: {
        assigned_to: data.assigned_to,
        // assignment_notes: data.notes, // Field may not exist in schema
        status: 'assigned',
        updated_at: new Date(),
      },
    });
  }

  async unassignAsset(assetId: string, userId: string) {
    await this.findOne(assetId, userId); // Verify ownership

    return this.prisma.assets.update({
      where: { id: assetId },
      data: {
        assigned_to: null,
        // assignment_notes: null, // Field may not exist in schema
        status: 'available',
        updated_at: new Date(),
      },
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
    const tenantId = await this.getUserTenant(userId);

    return this.prisma.$transaction(async (tx) => {
      const results: Awaited<ReturnType<typeof tx.assets.update>>[] = [];

      for (const transfer of transfers) {
        // Verify asset ownership
        const asset = await tx.assets.findFirst({
          where: { id: transfer.asset_id, tenant_id: tenantId },
        });

        if (!asset) {
          throw new NotFoundException(`Asset ${transfer.asset_id} not found`);
        }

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

  // ========== STATISTICS ==========
  async getStats(userId: string) {
    const tenantId = await this.getUserTenant(userId);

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

    // Assets by category
    const byCategory = await this.prisma.assets.groupBy({
      by: ['asset_category_id'],
      where: { tenant_id: tenantId },
      _count: true,
    });

    // Get category names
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
