import { useQuery } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

// Re-export the type the API actually exports. The three names previously
// re-exported here (PaymentAnalyticsMetrics, GatewayMetrics, PaymentTrend) do
// not exist in @/lib/api/financial and never did; nothing imported them, and
// the portal's typecheck gate compiles no files, so the broken re-export sat
// here unreported.
export type { PaymentAnalytics as PaymentMetrics } from '@/lib/api/financial';

export interface CountryMetrics {
  country: string;
  /** Exact decimal money; never a JSON number. */
  revenue: string;
  transaction_count: number;
}

/**
 * Payment analytics, optionally windowed.
 *
 * No default window: omitting the range means ALL TIME, which is what
 * /finance/analytics/payments answers and what the finance page has always
 * displayed. The previous 30-day default was invisible — the dates were
 * discarded before the request — so inventing one here now would silently
 * change that page from all-time to last-30-days.
 */
export function usePaymentAnalytics(
  startDate?: Date,
  endDate?: Date,
  timezone?: string,
) {
  const hasWindow = Boolean(startDate || endDate);
  return useQuery({
    queryKey: ['payment-analytics', startDate?.toISOString(), endDate?.toISOString(), timezone],
    enabled: !hasWindow || Boolean(timezone),
    queryFn: () => timezone
      ? financialApi.fetchPaymentAnalytics(startDate, endDate, timezone)
      : financialApi.fetchPaymentAnalytics(startDate, endDate),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
