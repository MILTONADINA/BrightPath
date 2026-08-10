import { backendApi } from '../backend-api-client';
import type { Payment } from './types';
import {
  mapInvoiceRows,
  type RawInvoiceWireRow,
} from './invoice-row-mapper';
import { fetchAllPages } from '../pagination';

interface StudentStatementPage {
  invoices: RawInvoiceWireRow[];
  payments: Payment[];
  summary: {
    totalInvoiced: number;
    totalPaid: number;
    totalOutstanding: number;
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
  const pages = await fetchAllPages<StudentStatementPage>(
    (page) => backendApi.get<StudentStatementPage>(
      `/finance/students/${studentId}/statement`,
      { params: { page, limit: 100 } },
    ),
    ({ invoices, payments }) => invoices.length === 0 && payments.length === 0,
  );
  const first = pages[0];
  const invoices = pages.flatMap((page) => page.invoices);
  const payments = pages.flatMap((page) => page.payments);
  return {
    invoices: mapInvoiceRows(invoices),
    payments,
    summary: first?.summary ?? {
      totalInvoiced: 0,
      totalPaid: 0,
      totalOutstanding: 0,
    },
  };
}
