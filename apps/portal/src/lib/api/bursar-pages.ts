import { backendApi } from './backendApi';
import { fetchAllRows, unwrapPage } from './pagination';
import type { Invoice, InvoiceStatus, Payment, StudentInfo } from './bursar';
import { toExactMoneyString } from '@/lib/exact-money';

export interface RawBursarInvoiceRow {
  id: string;
  tenant_id: string;
  student_id: string;
  currency?: string | null;
  total_amount?: string | null;
  amount_paid?: string | null;
  status: InvoiceStatus;
  due_date?: string | null;
  created_at: string;
  updated_at: string;
  students?: StudentInfo;
}

export function mapBursarInvoiceRow(row: RawBursarInvoiceRow): Invoice {
  return {
    ...row,
    total_amount: toExactMoneyString(row.total_amount ?? '0', 'invoice total'),
    paid_amount: toExactMoneyString(row.amount_paid ?? '0', 'invoice paid amount'),
  };
}

export async function fetchRecentBursarPayments(limit: number): Promise<Payment[]> {
  const page = unwrapPage(
    await backendApi.get<Payment[]>('/finance/payments', {
      params: { limit },
    })
  );
  return page.data;
}

export function fetchAllBursarPayments(params: {
  studentId?: string;
  status?: string;
  method?: string;
}): Promise<Payment[]> {
  return fetchAllRows<Payment>(
    (after) =>
      backendApi.get<Payment[]>('/finance/payments', {
        params: {
          ...(params.studentId ? { student_id: params.studentId } : {}),
          ...(params.status ? { status: params.status } : {}),
          ...(params.method ? { method: params.method } : {}),
          limit: 100,
          ...(after ? { after } : {}),
        },
      }),
    { resource: 'Bursar payments' }
  );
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
  const rows = await fetchAllRows<RawBursarInvoiceRow>(
    (after) =>
      backendApi.get<RawBursarInvoiceRow[]>('/finance/invoices', {
        params: {
          status: 'pending,partial,overdue',
          limit: 100,
          ...(after ? { after } : {}),
        },
      }),
    { resource: 'Outstanding accounts' }
  );
  return rows.sort(compareOutstandingRows).slice(0, displayLimit).map(mapBursarInvoiceRow);
}
