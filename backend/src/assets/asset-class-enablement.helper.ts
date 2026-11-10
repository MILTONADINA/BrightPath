import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Closed asset-class vocabulary (FR-001). Must match the migration CHECK in
 * supabase/migrations/20261110150530_asset_category_class.sql.
 */
export const ASSET_CLASS_CODES = [
  'ORDINARY_FURNITURE',
  'MEDICAL',
  'LABORATORY',
  'FOOD',
  'HAZARDOUS',
] as const;

export type AssetClassCode = (typeof ASSET_CLASS_CODES)[number];

/**
 * Only ordinary furniture is enabled. Each specialist class (medical,
 * laboratory, food, hazardous) stays denied until its own accounting, safety,
 * custody and access contract is supplied and approved; none has been, so none
 * is enabled. Enabling one class never enables another.
 */
const ENABLED_ASSET_CLASSES: ReadonlySet<string> = new Set<AssetClassCode>([
  'ORDINARY_FURNITURE',
]);

/** True only for a known class that is enabled. Unknown codes are not enabled. */
export function isAssetClassEnabled(code: string): boolean {
  return ENABLED_ASSET_CLASSES.has(code);
}

/**
 * Refuses an operation on a class that is not enabled, with the typed reason
 * CLASS_NOT_ENABLED. The denial names the class only; it carries no school or
 * record identifier.
 */
export function assertAssetClassEnabled(code: string): void {
  if (!isAssetClassEnabled(code)) {
    throw new ForbiddenException({
      code: 'ASSET.CLASS.NOT_ENABLED',
      message: 'This kind of asset or stock is not enabled for your school.',
      asset_class: code,
    });
  }
}

/**
 * Enforces the class of the category an asset is being registered under. A
 * category with no class (legacy, NULL) is not guessed into a class and is not
 * refused here; see the open question recorded for FR-001.
 */
export async function assertCategoryClassEnabled(
  prisma: Pick<PrismaService, 'asset_categories'>,
  tenantId: string,
  categoryId: string,
): Promise<void> {
  const category = await prisma.asset_categories.findFirst({
    where: { id: categoryId, tenant_id: tenantId },
    select: { asset_class_code: true },
  });
  if (category?.asset_class_code) {
    assertAssetClassEnabled(category.asset_class_code);
  }
}
