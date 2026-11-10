import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertAssetClassEnabled } from './asset-class-enablement.helper';
import { policyInForce } from './asset-policy-in-force.helper';

/**
 * FR-003 (BP-BLUEPRINT-0750-001): the category fields an operation depends on.
 * A NULL value means "not configured" and is never defaulted to a rate, unit,
 * currency or window.
 */
export const CATEGORY_POLICY_FIELDS = [
  'measure_unit',
  'valuation_currency',
  'maintenance_rule',
  'data_class',
] as const;

export interface CategoryPolicyRow {
  asset_class_code: string | null;
  measure_unit: string | null;
  valuation_currency: string | null;
  maintenance_rule: string | null;
  data_class: string | null;
  effective_from: Date | null;
  effective_to: Date | null;
}

/**
 * Converts a date-only or ISO string from the DTO to a Date for a @db.Date
 * column; null and undefined pass through so "not configured" stays explicit.
 */
export function toCategoryDate(
  value: Date | string | null | undefined,
): Date | null | undefined {
  if (value === undefined || value === null) return value;
  return value instanceof Date ? value : new Date(value);
}

/**
 * Names every required field the category lacks on `asOf`. The effective window
 * counts as missing when it is unset or does not cover the date.
 */
export function missingCategoryPolicyFields(
  category: CategoryPolicyRow,
  asOf: Date,
): string[] {
  const missing: string[] = CATEGORY_POLICY_FIELDS.filter(
    (field) => !category[field],
  );
  const { effective_from: from, effective_to: to } = category;
  const inWindow = from !== null && asOf >= from && (to === null || asOf < to);
  if (!inWindow) missing.push('effective_window');
  return missing;
}

/**
 * Gate for an asset operation under a category. Checks, in order, that the
 * category is tenant-scoped and present, that its class is enabled (FR-001,
 * fail closed on NULL), and that the policy is complete on `asOf` (FR-003). A
 * gap is refused with the typed reason ASSET.POLICY.INCOMPLETE naming the
 * missing fields only; no default is substituted.
 */
export async function assertCategoryOperable(
  prisma: Pick<
    PrismaService,
    'asset_categories' | 'asset_class_policy_versions'
  >,
  tenantId: string,
  categoryId: string,
  organizationId: string,
  asOf: Date = new Date(),
): Promise<void> {
  const category = await prisma.asset_categories.findFirst({
    where: { id: categoryId, tenant_id: tenantId },
    select: {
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
  assertAssetClassEnabled(category.asset_class_code);
  // FR-002: published versions govern; the mutable columns are only the
  // transitional check for a category that has never been versioned.
  const governing = await policyInForce(
    prisma,
    tenantId,
    categoryId,
    organizationId,
    asOf,
  );
  if (governing.state === 'IN_FORCE') return;
  const missing =
    governing.state === 'NO_VERSION_IN_FORCE'
      ? ['effective_window']
      : missingCategoryPolicyFields(category, asOf);
  if (missing.length > 0) {
    throw new UnprocessableEntityException({
      code: 'ASSET.POLICY.INCOMPLETE',
      message:
        'Value unknown - the asset category has no complete approved policy for this date.',
      missing,
    });
  }
}
