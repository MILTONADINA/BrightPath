import { backendApi } from '../backendApi';
import {
  assertStudentStatementResponse,
  type StudentStatementInvoice,
  type StudentStatementPayment,
} from './student-statement-validation';
import { isWireRecord } from './wire-response-validation';

export interface StudentFinancialSummarySnapshot {
  invoices: StudentStatementInvoice[];
  payments: StudentStatementPayment[];
  summary: {
    // Scalars are present only for exactly one currency (FR-033); see byCurrency.
    totalInvoiced: string | null;
    totalPaid: string | null;
    balance: string | null;
    currencies: string[];
    byCurrency: Array<{
      currency: string;
      totalInvoiced: string;
      totalPaid: string;
      totalOutstanding: string;
    }>;
  };
}

/**
 * Strict decoder for the parent/student-accessible legacy summary route.
 *
 * The endpoint exposes the canonical statement snapshot without its outer
 * completeness metadata and names outstanding money `balance`. Reconstruct
 * only that metadata from the actual arrays, normalize the one field name, and
 * pass the result through the same exact ledger validator used by statements.
 */
export async function fetchStudentFinancialSummarySnapshot(
  studentId: string,
): Promise<StudentFinancialSummarySnapshot> {
  const { data } = await backendApi.get<unknown>(
    `/finance/students/${studentId}/summary`,
  );
  if (!isWireRecord(data) || !isWireRecord(data.summary)) {
    throw new Error('Student financial summary is incomplete or inconsistent');
  }

  const snapshot = {
    invoices: data.invoices,
    payments: data.payments,
    summary: {
      totalInvoiced: data.summary.totalInvoiced,
      totalPaid: data.summary.totalPaid,
      totalOutstanding: data.summary.balance,
      currencies: data.summary.currencies,
      byCurrency: data.summary.byCurrency,
    },
  };
  const meta = {
    invoiceCount: Array.isArray(data.invoices) ? data.invoices.length : -1,
    paymentCount: Array.isArray(data.payments) ? data.payments.length : -1,
    complete: true,
  };

  try {
    assertStudentStatementResponse(snapshot, meta, studentId);
  } catch {
    throw new Error('Student financial summary is incomplete or inconsistent');
  }

  return {
    invoices: snapshot.invoices,
    payments: snapshot.payments,
    summary: {
      totalInvoiced: snapshot.summary.totalInvoiced,
      totalPaid: snapshot.summary.totalPaid,
      balance: snapshot.summary.totalOutstanding,
      currencies: snapshot.summary.currencies,
      byCurrency: snapshot.summary.byCurrency,
    },
  };
}
