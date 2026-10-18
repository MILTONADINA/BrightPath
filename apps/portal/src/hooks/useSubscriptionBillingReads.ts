import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

export function useSubscriptionBillingReads(
  tenantId: string | null | undefined,
  authenticated: boolean,
) {
  const invoices = useInfiniteQuery({
    queryKey: ['subscription-invoices', tenantId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      financialApi.fetchSubscriptionInvoicePage(pageParam, 20),
    getNextPageParam: (page) => page.meta.hasMore
      ? page.meta.nextCursor ?? undefined
      : undefined,
    enabled: authenticated,
  });
  const payments = useInfiniteQuery({
    queryKey: ['subscription-payments', tenantId],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      financialApi.fetchSubscriptionPaymentPage(pageParam, 20),
    getNextPageParam: (page) => page.meta.hasMore
      ? page.meta.nextCursor ?? undefined
      : undefined,
    enabled: !!tenantId,
  });
  const summary = useQuery({
    queryKey: ['subscription-billing-summary', tenantId],
    queryFn: financialApi.fetchSubscriptionBillingSummary,
    enabled: authenticated,
  });
  const history = useQuery({
    queryKey: ['billing-history', tenantId],
    queryFn: () => tenantId ? financialApi.fetchBillingHistory(tenantId) : [],
    enabled: !!tenantId,
  });
  const retry = () => {
    void Promise.all([invoices.refetch(), payments.refetch(), summary.refetch()]);
  };
  return {
    invoices: invoices.data?.pages.flatMap((page) => page.data) ?? [],
    payments: payments.data?.pages.flatMap((page) => page.data) ?? [],
    invoiceTotal: invoices.data?.pages[0]?.meta.total,
    paymentTotal: payments.data?.pages[0]?.meta.total,
    summary: summary.data,
    billingHistory: history.data,
    invoiceError: invoices.error,
    paymentError: payments.error,
    summaryError: summary.error,
    billingHistoryError: history.error,
    error: invoices.error ?? payments.error ?? summary.error,
    isLoading: invoices.isLoading || payments.isLoading || summary.isLoading,
    hasMoreInvoices: invoices.hasNextPage,
    hasMorePayments: payments.hasNextPage,
    loadMoreInvoices: invoices.fetchNextPage,
    loadMorePayments: payments.fetchNextPage,
    isLoadingMoreInvoices: invoices.isFetchingNextPage,
    isLoadingMorePayments: payments.isFetchingNextPage,
    retry,
    retryBillingHistory: history.refetch,
  };
}
