import type { PlanTemplate } from '@/types/common';
import type {
  PlatformRevenueTotal,
  PlatformStats,
  SubscriptionPlan,
  TenantAnalyticsComparisonRow,
} from './types';
import {
  requireArray,
  requireCurrencyBuckets,
  requireExactWireMoney,
  requireRecord,
} from './exact-response';

export function normalizePlatformStats(value: unknown): PlatformStats {
  const row = requireRecord(value, 'platform stats response');
  return {
    ...row,
    monthlyRevenue: requireExactWireMoney(
      row.monthlyRevenue,
      'monthlyRevenue',
    ),
  } as unknown as PlatformStats;
}

export function normalizePlatformRevenue(value: unknown): PlatformRevenueTotal {
  const row = requireRecord(value, 'platform revenue response');
  return {
    ...row,
    revenue: requireExactWireMoney(row.revenue, 'revenue'),
    byCurrency: requireCurrencyBuckets(row.byCurrency, 'byCurrency'),
  } as unknown as PlatformRevenueTotal;
}

export function normalizeSubscriptionPlans(value: unknown): SubscriptionPlan[] {
  return requireArray(value, 'subscription plans response').map((item, index) => {
    const row = requireRecord(item, `subscription plans response[${index}]`);
    return {
      ...row,
      price: requireExactWireMoney(
        row.price,
        `subscription plans response[${index}].price`,
      ),
    } as unknown as SubscriptionPlan;
  });
}

export function normalizeTenantAnalyticsComparison(
  value: unknown,
): TenantAnalyticsComparisonRow[] {
  return requireArray(value, 'tenant analytics response').map((item, index) => {
    const field = `tenant analytics response[${index}]`;
    const row = requireRecord(item, field);
    return {
      ...row,
      revenue: requireExactWireMoney(row.revenue, `${field}.revenue`),
      revenueByCurrency: requireCurrencyBuckets(
        row.revenueByCurrency,
        `${field}.revenueByCurrency`,
      ),
    } as unknown as TenantAnalyticsComparisonRow;
  });
}

export function normalizePlanTemplates(value: unknown): PlanTemplate[] {
  return requireArray(value, 'platform plans response').map((item, index) => {
    const field = `platform plans response[${index}]`;
    const row = requireRecord(item, field);
    const pricing = requireRecord(row.pricing, `${field}.pricing`);
    return {
      ...row,
      pricing: {
        ...pricing,
        monthly: requireExactWireMoney(pricing.monthly, `${field}.pricing.monthly`),
        annual: requireExactWireMoney(pricing.annual, `${field}.pricing.annual`),
      },
    } as unknown as PlanTemplate;
  });
}
