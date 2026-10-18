import { backendApi } from '../backend-api-client';
import { unwrapPage } from '../pagination';
import { assertStudentStatementResponse } from './student-statement-validation';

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
  const page = unwrapPage(
    await backendApi.get<unknown>(`/finance/students/${studentId}/statement`)
  );
  assertStudentStatementResponse(page.data, page.meta, studentId);
  const snapshot = page.data;
  return {
    invoices: snapshot.invoices.map(({ amount_paid, ...invoice }) => ({
      ...invoice,
      paid_amount: amount_paid ?? '0.00',
    })),
    payments: snapshot.payments,
    summary: snapshot.summary,
  };
}
