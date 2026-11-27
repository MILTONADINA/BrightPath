import { Prisma } from '@prisma/client';
import { assertInvoicePayable } from './payments-invoice-guards';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';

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
  // FR-009: the tenant's configured unit or a 422 refusal; no compiled default.
  return resolveTenantCurrency(tx, args.tenantId);
}
