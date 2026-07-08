import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AssetCategoriesService {
  constructor(private prisma: PrismaService) {}

  async getUserTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException('User tenant not found');
    }

    return user.tenant_id;
  }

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

    // @@unique([tenant_id, category_name]): a duplicate name (re-submit/
    // double-click) would otherwise raise a raw Prisma P2002 → opaque 500.
    // Pre-check and return a clean 409 (mirrors AssetInventoryService.create).
    const existing = await this.prisma.asset_categories.findFirst({
      where: { tenant_id: tenantId, category_name: data.category_name },
      select: { id: true },
    });
    if (existing)
      throw new ConflictException(
        `Asset category "${data.category_name}" already exists`,
      );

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

    const assetsCount = await this.prisma.assets.count({
      where: { asset_category_id: id },
    });

    if (assetsCount > 0) {
      throw new BadRequestException(
        'Cannot delete category that has assets assigned to it',
      );
    }

    return this.prisma.asset_categories.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
