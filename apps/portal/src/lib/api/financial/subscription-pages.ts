import { backendApi } from '../backend-api-client';
import { unwrapPage, type PageMeta } from '../pagination';
import type { SubscriptionInvoice, SubscriptionPayment } from './subscriptions';

export interface CursorPage<T> {
  data: T[];
  meta: Required<Pick<PageMeta, 'hasMore' | 'nextCursor' | 'total' | 'limit'>>;
}

export interface SubscriptionBillingSummary {
  totalInvoices: number;
  paidInvoices: number;
  pendingInvoices: number;
  overdueInvoices: number;
  amountsByCurrency: Array<{
    currency: string;
    totalRevenue: string;
    thisMonthRevenue: string;
    pendingAmount: string;
  }>;
}

async function page<T>(
  path: string,
  params: { limit?: number; after?: string; status?: string },
): Promise<CursorPage<T>> {
  const response = unwrapPage(
    await backendApi.get<T[]>(path, {
      params: {
        limit: params.limit ?? 20,
        ...(params.after ? { after: params.after } : {}),
        ...(params.status ? { status: params.status } : {}),
      },
    }),
  );
  if (
    typeof response.meta?.hasMore !== 'boolean' ||
    typeof response.meta.total !== 'number' ||
    typeof response.meta.limit !== 'number'
  ) {
    throw new Error('Subscription ledger omitted authoritative pagination metadata');
  }
  return {
    data: response.data,
    meta: {
      hasMore: response.meta.hasMore,
      nextCursor: response.meta.nextCursor ?? null,
      total: response.meta.total,
      limit: response.meta.limit,
    },
  };
}

export function fetchSubscriptionInvoicePage(after?: string, limit = 20) {
  return page<SubscriptionInvoice>('/finance/subscription-invoices/page', {
    after,
    limit,
  });
}

export function fetchSubscriptionPaymentPage(
  after?: string,
  limit = 20,
  status?: string,
) {
  return page<SubscriptionPayment>('/finance/subscription-payments/page', {
    after,
    limit,
    status,
  });
}

export async function fetchSubscriptionBillingSummary() {
  const { data } = await backendApi.get<SubscriptionBillingSummary>(
    '/finance/subscription-billing-summary',
  );
  return data;
}
