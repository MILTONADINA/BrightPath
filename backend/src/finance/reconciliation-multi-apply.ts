import { Prisma } from '@prisma/client';
import { creditInvoice } from './credit-invoice';

type Tx = Prisma.TransactionClient;

export interface InvoiceApplication {
  invoiceId: string;
  amount: number;
}

/**
 * Apply ONE payment across MULTIPLE invoices atomically inside the engine's tx.
 *
 * The single-invoice path ({@link ReconciliationMatchingService.applyPaymentToInvoice})
 * uses the scalar `payments.invoice_id` column as its "already applied" claim:
 * it sets `invoice_id` only `where invoice_id: null`, so a SECOND apply for the
 * same payment finds the column non-null, matches 0 rows, and silently skips the
 * credit. Looping that path over N invoices therefore credits only the first
 * invoice while every invoice is still reported as matched (R4-09).
 *
 * This helper claims the payment ONCE for the whole batch (idempotency against a
 * concurrent reconciliation of the same payment), then credits EACH invoice via
 * the canonical {@link creditInvoice} (atomic increment + recomputed status). It
 * returns the ids of the invoices it actually credited — the caller reports only
 * those as matched. A 0-row claim (payment already reconciled) credits nothing
 * and returns []. Joins the caller's transaction so the multi-invoice apply is
 * all-or-nothing.
 */
export async function applyPaymentAcrossInvoices(
  tx: Tx,
  paymentId: string,
  tenantId: string,
  applications: InvoiceApplication[],
): Promise<string[]> {
  if (applications.length === 0) return [];

  // Claim the payment once for the entire batch. Mark it with the first
  // invoice id (the scalar column can only hold one) so a concurrent
  // reconciliation of the same payment cannot re-apply it.
  const claimed = await tx.payments.updateMany({
    where: { id: paymentId, tenant_id: tenantId, invoice_id: null },
    data: { invoice_id: applications[0].invoiceId },
  });
  if (claimed.count === 0) return [];

  const credited: string[] = [];
  for (const { invoiceId, amount } of applications) {
    const status = await creditInvoice(tx, tenantId, invoiceId, amount);
    // creditInvoice returns null only when the invoice is missing under this
    // tenant — never report an uncredited invoice as matched.
    if (status !== null) credited.push(invoiceId);
  }
  return credited;
}
