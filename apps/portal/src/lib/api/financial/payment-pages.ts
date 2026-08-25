import { backendApi } from '../backend-api-client';
import { fetchAllRows, unwrapPage, type PageMeta } from '../pagination';
import type { Payment } from './types';

export interface PaymentListParams {
  status?: string;
  method?: string;
  student_id?: string;
  studentId?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  after?: string;
}

export interface PaymentPage {
  data: Payment[];
  meta: Required<Pick<PageMeta, 'hasMore' | 'nextCursor' | 'total' | 'limit'>>;
}

function toWireParams(params: PaymentListParams = {}) {
  return {
    ...(params.status ? { status: params.status } : {}),
    ...(params.method ? { method: params.method } : {}),
    ...(params.student_id ?? params.studentId
      ? { student_id: params.student_id ?? params.studentId }
      : {}),
    ...(params.startDate ? { start_date: params.startDate } : {}),
    ...(params.endDate ? { end_date: params.endDate } : {}),
    limit: params.limit ?? 100,
    ...(params.after ? { after: params.after } : {}),
  };
}

export async function fetchPaymentsPage(
  params: PaymentListParams = {},
): Promise<PaymentPage> {
  const page = unwrapPage(
    await backendApi.get<Payment[]>('/finance/payments', {
      params: toWireParams(params),
    }),
  );
  if (
    typeof page.meta?.hasMore !== 'boolean' ||
    typeof page.meta.total !== 'number' ||
    typeof page.meta.limit !== 'number'
  ) {
    throw new Error('Payment list omitted authoritative pagination metadata');
  }
  return {
    data: page.data,
    meta: {
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor ?? null,
      total: page.meta.total,
      limit: page.meta.limit,
    },
  };
}

export function fetchAllPaymentRows(params: PaymentListParams = {}) {
  return fetchAllRows<Payment>(
    (after) => fetchPaymentsPage({ ...params, limit: 100, after }),
    { resource: 'Payments', maxRows: 10_000 },
  );
}
