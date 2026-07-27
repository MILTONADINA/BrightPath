import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_CURRENCY } from '../finance/currency-default';

/**
 * Resolve the school's configured currency for legacy /financial writes.
 *
 * The invoice/payment columns default to KES, but BrightPath tenants span all
 * African markets. Relying on that column default makes a Nigerian tenant's
 * NGN invoice/payment persist as KES, so every displayed amount has the wrong
 * unit even though the numeric value looks plausible.
 */
export async function resolveTenantCurrency(
  prisma: PrismaService,
  tenantId: string,
): Promise<string> {
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { currency: true },
  });
  return tenant?.currency || DEFAULT_CURRENCY;
}

/**
 * Invoice-linked payments inherit the invoice unit, never the tenant fallback.
 *
 * A legacy NULL invoice currency means the invoices schema default (KES), not
 * the tenant's current currency; changing it here would reinterpret old debt.
 */
export function currencyForRecordedPayment(
  invoice: { currency: string | null } | null,
  tenantCurrency: string,
): string {
  return invoice ? invoice.currency || DEFAULT_CURRENCY : tenantCurrency;
}
