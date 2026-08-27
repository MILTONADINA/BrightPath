import { backendApi } from '../backend-api-client';
import {
  assertWithinMaterializationLimit,
  unwrapPage,
  type PageMeta,
} from '../pagination';
import type { Payment } from './types';
import { assertPaymentPage } from './payment-page-validation';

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
  meta: Required<Pick<PageMeta, 'hasMore' | 'nextCursor' | 'total' | 'limit'>> & {
    generation: string;
  };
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
    await backendApi.get<unknown>('/finance/payments', {
      params: toWireParams(params),
    }),
  );
  assertPaymentPage(page, { firstPage: !params.after });
  return {
    data: page.data,
    meta: {
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor ?? null,
      total: page.meta.total,
      limit: page.meta.limit,
      generation: page.meta.generation,
    },
  };
}

export async function fetchAllPaymentRows(
  params: PaymentListParams = {},
): Promise<Payment[]> {
  if (params.after) {
    throw new Error('A complete payment read cannot start from a continuation cursor');
  }
  const rows: Payment[] = [];
  const seen = new Set<string>();
  let after: string | undefined;
  let expectedTotal: number | undefined;
  let expectedGeneration: string | undefined;
  while (true) {
    const page = await fetchPaymentsPage({ ...params, limit: 100, after });
    expectedTotal ??= page.meta.total;
    expectedGeneration ??= page.meta.generation;
    if (
      page.meta.total !== expectedTotal ||
      page.meta.generation !== expectedGeneration
    ) {
      throw new Error('Payment pagination snapshot changed between pages');
    }
    assertWithinMaterializationLimit(rows.length + page.data.length, {
      resource: 'Payments',
      maxRows: 10_000,
    });
    rows.push(...page.data);
    if (new Set(rows.map((row) => row.id)).size !== rows.length) {
      throw new Error('Payment pagination repeated a row identity');
    }
    if (!page.meta.hasMore) {
      if (rows.length !== expectedTotal) {
        throw new Error('Payment pagination ended before the authoritative total');
      }
      return rows;
    }
    const next = page.meta.nextCursor;
    if (!next || next === after || seen.has(next)) {
      throw new Error('Payment pagination did not advance its cursor');
    }
    seen.add(next);
    after = next;
  }
}
