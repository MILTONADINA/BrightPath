import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_CURRENCY } from './currency-default';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { normalizeCurrencyCode } from '../common/iso-currency';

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

/**
 * The SQL twin of `sameCurrencyWhere`, for the raw aggregates.
 *
 * A NULL currency column means the schema default (KES), not "unknown" — so a
 * KES scope must include the legacy NULL rows, and a non-KES scope must exclude
 * them. Getting that backwards would silently drop every pre-migration invoice
 * out of a Kenyan school's revenue chart.
 */
export function sameCurrencySql(alias: string, currency: string): Prisma.Sql {
  // `alias` is interpolated raw, so it is checked rather than trusted — a
  // future caller passing anything but a table alias must fail loudly here
  // instead of concatenating into the statement.
  if (!/^[a-z_][a-z0-9_]*$/i.test(alias)) {
    throw new Error(`unsafe SQL alias: ${alias}`);
  }
  const column = Prisma.raw(
    `${assertSafeIdentifier(alias, 'currency alias', {
      allowUppercase: true,
    })}.currency`,
  );
  const code = normalizeCurrencyCode(currency);
  return code === DEFAULT_CURRENCY
    ? Prisma.sql`AND (upper(btrim(${column})) = ${DEFAULT_CURRENCY} OR ${column} IS NULL)`
    : Prisma.sql`AND upper(btrim(${column})) = ${code}`;
}
