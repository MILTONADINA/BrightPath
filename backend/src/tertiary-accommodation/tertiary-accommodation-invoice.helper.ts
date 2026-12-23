/**
 * The accommodation invoices of one allocation (feature 06 FR-016, O81). They
 * live in the one fee ledger; the allocation is named by the invoice number,
 * and the unique (tenant, invoice number) key keeps each number single.
 */
import { Prisma } from '@prisma/client';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';

export const ACCOMMODATION_FEE_CATEGORY = 'accommodation';
/** Voided and reissued charges of one allocation; far above any real case. */
export const ACCOMMODATION_INVOICE_LIMIT = 20;

export const accommodationInvoiceNumber = (
  allocationId: string,
  sequence: number,
) => `ACC-${allocationId}-${sequence}`;

export async function accommodationInvoices(
  tx: Pick<Prisma.TransactionClient, 'invoices'>,
  tenantId: string,
  allocationId: string,
) {
  const numbers = Array.from(
    { length: ACCOMMODATION_INVOICE_LIMIT },
    (_, index) => accommodationInvoiceNumber(allocationId, index + 1),
  );
  const all = await tx.invoices.findMany({
    where: { tenant_id: tenantId, invoice_number: { in: numbers } },
    take: ACCOMMODATION_INVOICE_LIMIT,
  });
  const live = all.find(
    (row) =>
      !row.deleted_at && !TERMINAL_CREDIT_STATUSES.includes(row.status ?? ''),
  );
  return { live, issued: all.length };
}
