import { backendApi } from '../backend-api-client';
import type { Payment } from './types';
import { mapInvoiceRows, type RawInvoiceWireRow } from './invoice-row-mapper';
import { unwrapPage } from '../pagination';

interface StudentStatementPage {
  invoices: RawInvoiceWireRow[];
  payments: Payment[];
  summary: {
    totalInvoiced: string;
    totalPaid: string;
    totalOutstanding: string;
  };
}

/**
 * A student's account statement: their invoices, their payments, and the
 * summary totals.
 *
 * Split out of invoices.ts, which sits at the 300-line portal cap.
 *
 * The invoices come back as raw Prisma rows, so they MUST go through
 * mapInvoiceRows: the column is `amount_paid` while the portal type says
 * `paid_amount`. Without the mapping the downloadable Account Statement printed
 * "KES 0" in the Paid column on every line and an Outstanding equal to the full
 * invoice — overstating what a family owes by exactly what they had already
 * paid. See invoice-row-mapper.ts.
 */
export async function fetchStudentStatement(studentId: string) {
  const { data: snapshot } = unwrapPage(
    await backendApi.get<StudentStatementPage>(`/finance/students/${studentId}/statement`, {
      params: { limit: 100 },
    })
  );
  return {
    invoices: mapInvoiceRows(snapshot?.invoices ?? []),
    payments: snapshot?.payments ?? [],
    summary: snapshot?.summary ?? {
      totalInvoiced: '0.00',
      totalPaid: '0.00',
      totalOutstanding: '0.00',
    },
  };
}
