import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  assertAssetClassEnabled,
  isAssetClassEnabled,
} from './asset-class-enablement.helper';
import {
  CATEGORY_POLICY_FIELDS,
  missingCategoryPolicyFields,
  toCategoryDate,
} from './asset-category-policy.helper';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';

@Injectable()
export class AssetCategoriesService {
  constructor(private prisma: PrismaService) {}

  async getUserTenant(userId: string): Promise<string> {
    // No caller id: refuse before the lookup (Prisma rejects an undefined key).
    const user = userId
      ? await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        })
      : null;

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

  /**
   * FR-001 / FR-003: reports whether a category can carry assets today, without
   * writing anything. `operable` is true only when the class is enabled and no
   * required policy field (or effective window) is missing; nothing is defaulted.
   */
  async getCategoryPolicyStatus(id: string, userId: string) {
    const tenantId = await this.getUserTenant(userId);
    const category = await this.prisma.asset_categories.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        id: true,
        asset_class_code: true,
        measure_unit: true,
        valuation_currency: true,
        maintenance_rule: true,
        data_class: true,
        effective_from: true,
        effective_to: true,
      },
    });
    if (!category) throw new NotFoundException('Asset category not found');
    const classEnabled = isAssetClassEnabled(category.asset_class_code);
    const missing = missingCategoryPolicyFields(category, new Date());
    return {
      category_id: category.id,
      asset_class_code: category.asset_class_code,
      class_enabled: classEnabled,
      required_fields: [...CATEGORY_POLICY_FIELDS, 'effective_window'],
      missing,
      operable: classEnabled && missing.length === 0,
    };
  }

  async createCategory(
    data: Prisma.asset_categoriesCreateInput,
    userId: string,
  ) {
    const tenantId = await this.getUserTenant(userId);
    // FR-001 (BP-BLUEPRINT-0749-001): a specialist class is denied at creation.
    if (typeof data.asset_class_code === 'string')
      assertAssetClassEnabled(data.asset_class_code);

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
        asset_class_code: data.asset_class_code,
        measure_unit: data.measure_unit,
        valuation_currency: data.valuation_currency,
        maintenance_rule: data.maintenance_rule,
        data_class: data.data_class,
        effective_from: toCategoryDate(data.effective_from),
        effective_to: toCategoryDate(data.effective_to),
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

    // FR-001: moving a category into a specialist class is denied the same way.
    if (typeof data.asset_class_code === 'string')
      assertAssetClassEnabled(data.asset_class_code);

    return this.prisma.asset_categories.update({
      where: { id, tenant_id: tenantId },
      data: {
        ...data,
        // FR-003: date-only strings become Dates for the @db.Date window.
        effective_from:
          typeof data.effective_from === 'string'
            ? new Date(data.effective_from)
            : data.effective_from,
        effective_to:
          typeof data.effective_to === 'string'
            ? new Date(data.effective_to)
            : data.effective_to,
      },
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

    // assets.asset_category_id is onDelete: Cascade, so counting and then
    // deleting in two statements let an asset committed in between escape the
    // guard and be cascade-erased — both requests reported success and the new
    // asset was gone with nothing logged. Hold the category row locked across
    // the count AND the delete (see locked-parent-delete.helper.ts).
    return deleteParentWithLockedGuard(
      this.prisma,
      'asset_categories',
      id,
      tenantId,
      () => new NotFoundException('Asset category not found'),
      async (tx) => {
        const assetsCount = await tx.assets.count({
          where: { asset_category_id: id },
        });

        if (assetsCount > 0) {
          throw new BadRequestException(
            'Cannot delete category that has assets assigned to it',
          );
        }

        return tx.asset_categories.deleteMany({
          where: { id, tenant_id: tenantId },
        });
      },
    );
  }
}
