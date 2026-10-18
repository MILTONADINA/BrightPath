import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import * as financialApi from '@/lib/api/financial';

/**
 * Complete, bounded subscription-ledger reads for reports and exports.
 *
 * Interactive tables use cursor pages so they never render an unbounded list.
 * Report and export consumers cannot reduce only those loaded pages, though, so
 * these cached queries exhaust the same cursor feeds and fail if the API omits
 * continuation metadata or crosses the explicit 10,000-row client bound.
 */
export function useCompleteSubscriptionBilling() {
  const { profile } = useAuth();
  const authenticated = !!profile?.tenant_id || !!profile?.id;

  const invoices = useQuery({
    queryKey: ['subscription-invoices-complete', profile?.tenant_id],
    queryFn: financialApi.fetchSubscriptionInvoices,
    enabled: authenticated,
  });
  const payments = useQuery({
    queryKey: ['subscription-payments-complete', profile?.tenant_id],
    queryFn: () => financialApi.fetchSubscriptionPayments(),
    enabled: authenticated,
  });

  return {
    invoices: invoices.data ?? [],
    payments: payments.data ?? [],
    isLoading: invoices.isLoading || payments.isLoading,
    error: invoices.error ?? payments.error,
    retry: () => Promise.all([invoices.refetch(), payments.refetch()]),
  };
}
