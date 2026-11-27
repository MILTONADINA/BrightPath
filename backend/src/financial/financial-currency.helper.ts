import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireExplicitCurrency } from '../finance/currency-default';

type TenantCurrencyReader =
  Pick<PrismaService, 'tenants'> | Prisma.TransactionClient;

/**
 * Resolve the tenant's configured currency for writes that create a money row
 * with no source record of its own (FR-009, BP-GLOBAL-AC-006).
 *
 * The configured value is the ONLY source: a missing tenant row, an empty
 * column or an unsupported code is refused with FINANCE.CURRENCY.UNRESOLVED
 * (422) — never coalesced to KES or any other compiled-in unit.
 *
 * Schools carry no currency column today (schema.prisma model schools); a
 * school-level configured currency is an open question recorded for feature 19,
 * so the tenant's configuration is the scope currency until one exists.
 */
export async function resolveTenantCurrency(
  prisma: TenantCurrencyReader,
  tenantId: string,
): Promise<string> {
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { currency: true },
  });
  return requireExplicitCurrency(tenant?.currency, 'tenant configuration');
}

/**
 * Invoice-linked payments inherit the invoice's own unit, never the tenant's.
 *
 * A NULL invoice currency is UNRESOLVED, not "KES": the payment is refused
 * rather than reinterpreting old debt in a unit the invoice never recorded.
 * Unlinked payments use the (already resolved) tenant currency.
 */
export function currencyForRecordedPayment(
  invoice: { currency: string | null } | null,
  tenantCurrency: string,
): string {
  return invoice
    ? requireExplicitCurrency(invoice.currency, 'invoice')
    : requireExplicitCurrency(tenantCurrency, 'tenant configuration');
}
