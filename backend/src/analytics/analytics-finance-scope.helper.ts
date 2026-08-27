import { Prisma } from '@prisma/client';
import { sameCurrencyWhere } from '../finance/reconciliation-currency';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Exact Decimal coercion for database money aggregates. */
export function analyticsMoneyDecimal(
  value: Prisma.Decimal | number | bigint | string | null | undefined,
): Prisma.Decimal {
  if (value == null) return new Prisma.Decimal(0);
  return new Prisma.Decimal(
    typeof value === 'bigint' ? value.toString() : value,
  );
}

/**
 * The one invoice denomination represented by tenant dashboard/insight money.
 *
 * A tenant may retain historical invoices in several currencies after changing
 * its configured unit. Every scalar aggregate must therefore carry the same
 * per-row currency predicate as the unit returned beside it.
 */
export async function analyticsInvoiceCurrencyScope(
  prisma: PrismaService,
  tenantId: string,
): Promise<{
  currency: string;
  currencyWhere: ReturnType<typeof sameCurrencyWhere>;
}> {
  const currency = await resolveTenantCurrency(prisma, tenantId);
  return { currency, currencyWhere: sameCurrencyWhere(currency) };
}

/** Whole-percent ratio calculated from exact money values, never IEEE floats. */
export function exactCollectionRate(
  collected: Prisma.Decimal,
  invoiced: Prisma.Decimal,
): number {
  if (invoiced.isZero() || invoiced.isNegative()) return 0;
  return collected.mul(100).div(invoiced).toDecimalPlaces(0).toNumber(); // justified: dimensionless whole percentage emitted only after exact Decimal money division.
}
