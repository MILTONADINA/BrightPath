import { Injectable } from '@nestjs/common';
import { toMinorUnits } from '../finance-adjustments/finance-adjustments-money.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { BillingCatalogFeatureDto } from './dto/billing-catalog-feature.dto';

/**
 * Read-only access to the GLOBAL plan-builder catalogs used by the owner
 * CustomPlanBuilder. These are platform-level reference tables with NO
 * tenant_id — every owner/platform-admin sees the same active catalog. Only
 * active rows are returned; the portal matches rows by their `key`/`rule_type`.
 */
@Injectable()
export class BillingCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  /** Published features with a price: key, name, amount and its currency only. */
  async listFeatures(): Promise<BillingCatalogFeatureDto[]> {
    const rows = await this.prisma.plan_feature_catalog.findMany({
      where: {
        is_active: true,
        base_price: { not: null },
        currency: { not: null },
      },
      select: { key: true, name: true, base_price: true, currency: true },
      orderBy: { name: 'asc' },
      take: 200,
    });
    return rows.flatMap(({ key, name, base_price, currency }) =>
      base_price && currency
        ? [
            {
              key,
              name,
              price_minor: toMinorUnits(
                base_price.toFixed(2),
                currency,
              ).toString(),
              currency,
            },
          ]
        : [],
    );
  }

  /** Numeric parameters (e.g. max_seats) with tiered pricing. */
  listParameters() {
    return this.prisma.plan_parameter_catalog.findMany({
      where: { is_active: true },
      orderBy: { name: 'asc' },
      take: 200,
    });
  }

  /** Flat-price addon options. */
  listAddons() {
    return this.prisma.plan_addon_catalog.findMany({
      where: { is_active: true },
      orderBy: { name: 'asc' },
      take: 200,
    });
  }

  /** Pricing modifiers (institution multiplier, multi-school, annual prepay). */
  listPricingRules() {
    return this.prisma.plan_pricing_rules.findMany({
      where: { is_active: true },
      orderBy: { rule_type: 'asc' },
      take: 200,
    });
  }
}
