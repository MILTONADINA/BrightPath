import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';
import { requireExplicitCurrency } from './currency-default';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';

/**
 * Tenant + currency scope for every finance-dashboard aggregate.
 *
 * WHY THE CURRENCY IS PART OF THE SCOPE. `invoices.currency` and
 * `payments.currency` are `String? @default("KES")` and a tenant's own unit is
 * `tenants.currency String @default("KES")` — so a single tenant's rows can and
 * do carry more than one denomination: everything written before
 * resolveTenantCurrency() landed persisted as KES/NULL, while everything
 * written since stamps the tenant's real unit (NGN, GHS, ZAR…). Summing those
 * together produces a scalar in no currency at all, which the portal then
 * renders with the tenant's symbol — "₦" over a number that is part naira and
 * part shilling.
 *
 * The sibling aggregates on /finance/stats and /financial/stats were narrowed
 * for exactly this reason (invoice-stats.helper.ts, financial-fee-stats.helper
 * .ts); /finance/analytics/* was not, so the two dashboards disagreed.
 */
export type AnalyticsScope = { tenantId: string; currency: string };

export async function analyticsScope(
  prisma: PrismaService,
  userId: string,
): Promise<AnalyticsScope | null> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  const tenantId = user?.tenant_id ?? null;
  if (!tenantId) return null;
  return { tenantId, currency: await resolveTenantCurrency(prisma, tenantId) };
}

/** Closed set of table aliases the currency filter is applied to. */
const CURRENCY_ALIASES = [
  'i',
  'p',
  'invoices',
  'integrity_base_invoice',
  'integrity_base_payment',
] as const;

/**
 * The SQL twin of `sameCurrencyWhere`, for the raw aggregates.
 *
 * FR-009: a NULL currency column is UNRESOLVED, not KES. It matches no scope
 * currency, so an unresolved row is never summed into any currency's totals;
 * it stays visible through the per-currency report buckets instead.
 */
export function sameCurrencySql(alias: string, currency: string): Prisma.Sql {
  // `alias` is interpolated raw, so the one shared guard checks it (INV-SEC-033)
  // instead of trusting the caller.
  const column = Prisma.raw(
    `${assertSafeIdentifier(alias, 'currency alias', {
      allowed: CURRENCY_ALIASES,
    })}.currency`,
  );
  const code = requireExplicitCurrency(currency, 'report scope');
  return Prisma.sql`AND upper(btrim(${column})) = ${code}`;
}
