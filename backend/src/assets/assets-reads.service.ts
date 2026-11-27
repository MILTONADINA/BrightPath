import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssetCategoriesService } from './asset-categories.service';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { ASSET_ADMIN_ROLES, ASSET_READ_ROLES } from './assets-policy.roles';
import { purchaseValueByCurrency } from './asset-money-totals.helper';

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
@Injectable()
export class AssetsReadsService {
  constructor(
    private prisma: PrismaService,
    private readonly categories: AssetCategoriesService,
  ) {}

  private async organizationWhere(
    tenantId: string,
    userId: string,
    roles: readonly string[],
  ): Promise<Prisma.assetsWhereInput> {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      roles,
    );
    return scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } };
  }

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

    const where: Prisma.assetsWhereInput = {
      tenant_id: tenantId,
      ...(await this.organizationWhere(
        tenantId,
        options.userId,
        ASSET_READ_ROLES,
      )),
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
        include: { asset_categories: true },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ asset_name: 'asc' }, { id: 'asc' }],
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
    return this.findOneForCapability(id, userId, ASSET_READ_ROLES);
  }

  async findOneForCapability(
    id: string,
    userId: string,
    capabilityRoles: readonly string[],
  ) {
    const tenantId = await this.categories.getUserTenant(userId);
    const organization = await this.organizationWhere(
      tenantId,
      userId,
      capabilityRoles,
    );
    const asset = await this.prisma.assets.findFirst({
      where: { id, tenant_id: tenantId, ...organization },
      include: { asset_categories: true },
    });
    if (!asset) throw new NotFoundException('Asset not found');
    return asset;
  }

  async getStats(userId: string) {
    const tenantId = await this.categories.getUserTenant(userId);
    const organization = await this.organizationWhere(
      tenantId,
      userId,
      ASSET_ADMIN_ROLES,
    );
    const assetWhere: Prisma.assetsWhereInput = {
      tenant_id: tenantId,
      ...organization,
    };
    // Count the status vocabulary that is actually written: assign/unassign
    // stamp 'assigned'/'available'; the form + create-default use the
    // in_use/in_storage/under_repair/disposed/missing set. There is no
    // 'maintenance'/'retired' status anywhere, so those buckets are dropped.
    const countByStatus = (status: string) =>
      this.prisma.assets.count({ where: { ...assetWhere, status } });
    const [
      total,
      available,
      assigned,
      in_use,
      in_storage,
      under_repair,
      disposed,
      missing,
    ] = await Promise.all([
      this.prisma.assets.count({ where: assetWhere }),
      countByStatus('available'),
      countByStatus('assigned'),
      countByStatus('in_use'),
      countByStatus('in_storage'),
      countByStatus('under_repair'),
      countByStatus('disposed'),
      countByStatus('missing'),
    ]);

    const byCategory = await this.prisma.assets.groupBy({
      by: ['asset_category_id'],
      where: assetWhere,
      _count: true,
    });

    const categoryIds = byCategory.map((item) => item.asset_category_id);
    const categoryNames = categoryIds.length
      ? await this.prisma.asset_categories.findMany({
          // INV-TRUTH-004: enrich the complete aggregate through its exact id
          // set. The former tenant-wide take:200 made valid later categories
          // indistinguishable from deleted categories labelled "Unknown".
          where: { tenant_id: tenantId, id: { in: categoryIds } },
          select: { id: true, category_name: true },
          take: categoryIds.length,
        })
      : [];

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

    const totals = await purchaseValueByCurrency(this.prisma, assetWhere);
    return {
      total,
      available,
      assigned,
      in_use,
      in_storage,
      under_repair,
      disposed,
      missing,
      byCategory: categoriesWithCounts,
      purchaseValueByCurrency: totals,
    };
  }
}
