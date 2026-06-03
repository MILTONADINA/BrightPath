import { useQuery } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

// Re-export types from API
export type { PaymentAnalyticsMetrics as PaymentMetrics, GatewayMetrics, PaymentTrend } from '@/lib/api/financial';

export interface CountryMetrics {
  country: string;
  revenue: number;
  transaction_count: number;
}

/**
 * Hook to fetch payment analytics
 */
export function usePaymentAnalytics(startDate?: Date, endDate?: Date) {
  return useQuery({
    queryKey: ['payment-analytics', startDate?.toISOString(), endDate?.toISOString()],
    queryFn: async () => {
      const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = endDate || new Date();
      return financialApi.fetchPaymentAnalytics(start, end);
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
