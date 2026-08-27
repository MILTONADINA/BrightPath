import type { Invoice, InvoiceStatus, Payment, StudentInfo } from './bursar';
import { toExactMoneyString } from '@/lib/exact-money';
import { fetchInvoiceRows } from './financial/invoice-list-pages';
import {
  fetchAllPaymentRows,
  fetchPaymentsPage,
} from './financial/payment-pages';

export interface RawBursarInvoiceRow {
  id: string;
  tenant_id: string;
  student_id: string;
  currency?: string | null;
  total_amount: string;
  amount_paid: string | null;
  status: InvoiceStatus;
  due_date?: string | null;
  created_at: string;
  updated_at: string;
  students?: StudentInfo;
}

export function mapBursarInvoiceRow(row: RawBursarInvoiceRow): Invoice {
  return {
    ...row,
    total_amount: toExactMoneyString(row.total_amount, 'invoice total'),
    // amount_paid is the one contract-authorized nullable money field: the DB
    // default gives NULL legacy rows the exact semantic value zero. Absence is
    // rejected by the strict invoice decoder before this mapper runs.
    paid_amount: toExactMoneyString(row.amount_paid === null ? '0' : row.amount_paid, 'invoice paid amount'),
  };
}

export async function fetchRecentBursarPayments(limit: number): Promise<Payment[]> {
  return (await fetchPaymentsPage({ limit })).data;
}

export function fetchAllBursarPayments(params: {
  studentId?: string;
  status?: string;
  method?: string;
}): Promise<Payment[]> {
  return fetchAllPaymentRows({
    ...(params.studentId ? { student_id: params.studentId } : {}),
    ...(params.status ? { status: params.status } : {}),
    ...(params.method ? { method: params.method } : {}),
  });
}

const STATUS_PRIORITY: Record<InvoiceStatus, number> = {
  overdue: 0,
  partial: 1,
  pending: 2,
  paid: 3,
  cancelled: 4,
};

function compareOutstandingRows(a: RawBursarInvoiceRow, b: RawBursarInvoiceRow) {
  const byStatus = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
  if (byStatus !== 0) return byStatus;
  const byDueDate = (a.due_date ?? '9999-12-31').localeCompare(b.due_date ?? '9999-12-31');
  if (byDueDate !== 0) return byDueDate;
  return a.id.localeCompare(b.id);
}

export async function fetchOutstandingBursarAccounts(displayLimit: number): Promise<Invoice[]> {
  const rows = await fetchInvoiceRows({ status: 'pending,partial,overdue' });
  return (rows as RawBursarInvoiceRow[])
    .sort(compareOutstandingRows)
    .slice(0, displayLimit)
    .map(mapBursarInvoiceRow);
}
