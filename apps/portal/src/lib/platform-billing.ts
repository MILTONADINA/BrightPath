/**
 * plan_catalog carries an integer-cents identity mirror while its public
 * monthly/yearly prices are exact Decimal major-unit strings. Both represent
 * the platform's published USD price book. Tenant fee invoices are a separate,
 * local-currency ledger and must not use this constant.
 */
import { exactMoneyDisplayNumber } from '@/lib/exact-money';

export const PLAN_CATALOG_CURRENCY = "USD" as const;

/** Format a bounded exact USD plan price at the presentation boundary. */
export function formatPlatformPlanPrice(value: unknown): string | null {
  const display = exactMoneyDisplayNumber(value);
  return display === null
    ? null
    : new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: PLAN_CATALOG_CURRENCY,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(display);
}

/** Canonical denomination of subscription_invoices/subscription_payments. */
export const SUBSCRIPTION_LEDGER_CURRENCY = "USD" as const;
