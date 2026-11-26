/**
 * FR-022: the eligible obligations of one settlement are the learner's
 * outstanding invoices. GET finance/students/:studentId/invoices/unpaid
 * (FinanceStudentFinanceController.getStudentUnpaidInvoices) returns the
 * complete, tenant- and school-scoped set of the learner's invoices in an
 * outstanding status as raw rows; Prisma decimals arrive as strings. The
 * server still enforces payer, learner, currency and headroom on allocation.
 */
import { backendApi } from '@/lib/api/backend-api-client';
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
  const { data } = await collectionRead(() =>
    backendApi.get<LearnerOutstandingInvoice[]>(learnerOutstandingInvoicesPath(studentId)),
  );
  return data;
}
