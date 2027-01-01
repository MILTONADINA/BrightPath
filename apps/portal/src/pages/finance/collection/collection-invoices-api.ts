/**
 * FR-022: the eligible obligations of one settlement are the learner's
 * outstanding invoices. GET finance/students/:studentId/invoices/unpaid
 * (FinanceStudentFinanceController.getStudentUnpaidInvoices) returns the
 * tenant- and school-scoped invoices of the learner in an outstanding status
 * as keyset pages of at most 100 raw rows, all of which are read here; Prisma decimals arrive as strings. The
 * server still enforces payer, learner, currency and headroom on allocation.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { fetchAllRows } from '@/lib/api/pagination';
import { collectionRead } from './collection-online-only';

/** The fields of the raw invoice row the allocation picker reads. */
export interface LearnerOutstandingInvoice {
  id: string;
  invoice_number: string;
  total_amount: string;
  /** Stored on issue; NULL on an untouched legacy row. */
  balance: string | null;
  currency: string | null;
  due_date: string;
  status: string;
}

const learnerOutstandingInvoicesPath = (studentId: string) =>
  `/finance/students/${encodeURIComponent(studentId)}/invoices/unpaid`;

export async function listLearnerOutstandingInvoices(
  studentId: string,
): Promise<LearnerOutstandingInvoice[]> {
  return fetchAllRows<LearnerOutstandingInvoice>(
    (after) =>
      collectionRead(() =>
        backendApi.get<LearnerOutstandingInvoice[]>(learnerOutstandingInvoicesPath(studentId), {
          params: { limit: 100, ...(after ? { after } : {}) },
        }),
      ),
    { resource: 'Outstanding invoices' },
  );
}
