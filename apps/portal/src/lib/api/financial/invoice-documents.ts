/**
 * Financial API — invoice document generation (PDF data + edge renderer).
 */

import { backendApi } from '../backend-api-client';

/**
 * One invoice row plus its items and student, as served by
 * `GET /finance/invoices/:id/pdf-data` (FinanceInvoiceOpsService.getPdfData —
 * a `findFirst` with includes, so every scalar on the row is present).
 *
 * `currency` is on the wire and MUST be used to label the amounts: the fallback
 * invoice document used to print a `$` over a KES debt, which
 * backend/src/finance/currency-default.ts records as a ~130x misstatement.
 */
export interface InvoiceWithDetails {
  id: string;
  invoice_number: string;
  currency?: string | null;
  total_amount?: string | null;
  amount_paid?: string | null;
  paid_amount?: string | null;
  due_date?: string | null;
  issue_date?: string | null;
  status?: string | null;
  balance?: string | null;
  created_at: string;
  /**
   * The Prisma RELATION field name, camelCase — `invoiceItems`, not
   * `invoice_items`. schema.prisma declares `invoiceItems invoice_items[]`
   * with no @map, so that is the JSON key on the wire; reading the snake_case
   * name rendered the fallback invoice with a total and an EMPTY line-item
   * table.
   */
  invoiceItems?: Array<{ id?: string; description?: string | null; amount?: string | null }>;
  students?: {
    first_name?: string | null;
    last_name?: string | null;
    admission_number?: string | null;
    profiles?: { full_name?: string | null } | null;
  } | null;
}

export async function fetchInvoiceForPDF(
  invoiceId: string,
): Promise<InvoiceWithDetails> {
  const { data } = await backendApi.get<InvoiceWithDetails>(
    `/finance/invoices/${invoiceId}/pdf-data`,
  );
  return data;
}

export async function generateInvoicePDFViaEdge(invoiceId: string): Promise<string> {
  const { data } = await backendApi.post<{ url: string }>('/finance/invoices/pdf', { invoiceId });
  return data.url;
}
