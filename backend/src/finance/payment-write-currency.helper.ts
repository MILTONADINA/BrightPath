import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DEFAULT_CURRENCY } from './currency-default';
import { assertInvoicePayable } from './payments-invoice-guards';
import {
  isSupportedCurrencyCode,
  normalizeCurrencyCode,
} from '../common/iso-currency';

/**
 * Resolve the authoritative unit for a manual payment before it is inserted.
 * Invoice-linked money inherits the historical invoice currency; unlinked money
 * uses the tenant's configured currency. In both cases this overrides any
 * unchecked/internal caller value so a numeric match cannot cross currencies.
 */
export async function resolvePaymentWriteCurrency(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    invoiceId?: string | null;
    studentId: string;
    amount: unknown;
  },
): Promise<string> {
  if (args.invoiceId) {
    return assertInvoicePayable(
      tx,
      args.tenantId,
      args.invoiceId,
      args.studentId,
      args.amount,
    );
  }
  const tenant = await tx.tenants.findUnique({
    where: { id: args.tenantId },
    select: { currency: true },
  });
  const currency = normalizeCurrencyCode(tenant?.currency || DEFAULT_CURRENCY);
  if (!isSupportedCurrencyCode(currency)) {
    throw new ConflictException(
      'Tenant currency is not a supported canonical ISO 4217 code',
    );
  }
  return currency;
}
