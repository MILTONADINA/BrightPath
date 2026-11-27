import { backendApi } from '../backend-api-client';
import { unwrapPage } from '../pagination';
import type { SubscriptionInvoice } from './subscriptions';

export interface PlatformInvoiceCurrencyTotal {
  /** null = invoices with no recorded currency (FR-009). */
  currency: string | null;
  amount: string;
}

export interface PlatformSubscriptionInvoicePage {
  data: SubscriptionInvoice[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
  totals: {
    paid: PlatformInvoiceCurrencyTotal[];
    pending: PlatformInvoiceCurrencyTotal[];
    overdue: PlatformInvoiceCurrencyTotal[];
  };
}

export async function fetchAllSubscriptionInvoices(): Promise<
  SubscriptionInvoice[]
> {
  const { data, meta } = unwrapPage(
    await backendApi.get<SubscriptionInvoice[]>(
      '/finance/subscription-invoices/all',
      { params: { limit: 100 } },
    ),
  );
  // INV-TRUTH-004: one page only. A capped page must never be read as the ledger.
  if (meta?.hasMore) {
    throw new Error(
      'Subscription invoice list exceeds one page; use the paged subscription ledger',
    );
  }
  return data;
}

export async function fetchPlatformSubscriptionInvoicePage(
  page = 1,
  limit = 100,
): Promise<PlatformSubscriptionInvoicePage> {
  const { data } = await backendApi.get<PlatformSubscriptionInvoicePage>(
    '/finance/platform/subscription-invoices',
    { params: { page, limit } },
  );
  return data;
}

export async function updatePlatformSubscriptionInvoice(
  invoiceId: string,
  params: { status?: 'pending' | 'cancelled'; due_date?: string },
): Promise<void> {
  await backendApi.patch(
    `/finance/platform/subscription-invoices/${invoiceId}`,
    params,
  );
}

export async function downloadPlatformSubscriptionInvoicePdf(
  invoiceId: string,
): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(
    `/finance/platform/subscription-invoices/${invoiceId}/pdf`,
  );
  return data.url;
}

export async function resendPlatformSubscriptionInvoice(
  invoiceId: string,
  sendOperationId: string,
): Promise<{ sent: boolean; message?: string }> {
  const { data } = await backendApi.post<{ sent: boolean; message?: string }>(
    `/finance/platform/subscription-invoices/${invoiceId}/resend`,
    undefined,
    {
      headers: {
        'idempotency-key': `subscription-invoice:${invoiceId}:${sendOperationId}`,
      },
    },
  );
  return data;
}

export async function fetchRecentSubscriptionInvoices(
  limit = 10,
): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>(
    '/finance/subscription-invoices/recent',
    { params: { limit } },
  );
  return data;
}

export async function fetchUpcomingDueInvoices(
  days = 30,
): Promise<SubscriptionInvoice[]> {
  const { data } = await backendApi.get<SubscriptionInvoice[]>(
    '/finance/subscription-invoices/upcoming',
    { params: { days } },
  );
  return data;
}
