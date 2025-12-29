import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface PaymentMetrics {
  total_revenue: number;
  total_transactions: number;
  success_rate: number;
  failed_transactions: number;
  by_gateway: GatewayMetrics[];
  by_country: CountryMetrics[];
  trend: PaymentTrend[];
}

export interface GatewayMetrics {
  gateway_name: string;
  revenue: number;
  transaction_count: number;
  success_rate: number;
  avg_transaction_value: number;
}

export interface CountryMetrics {
  country: string;
  revenue: number;
  transaction_count: number;
}

export interface PaymentTrend {
  date: string;
  revenue: number;
  transactions: number;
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

      // Fetch payment data from payments table
      const { data: payments, error } = await supabase
        .from('payments')
        .select('*')
        .gte('payment_date', start.toISOString())
        .lte('payment_date', end.toISOString());

      if (error) throw error;

      // Calculate metrics
      const totalRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
      const successfulPayments = payments.filter(p => p.status === 'completed');
      const failedPayments = payments.filter(p => p.status === 'failed');

      // Group by gateway
      const byGateway = payments.reduce((acc, p) => {
        const gateway = p.payment_method || 'Unknown';
        if (!acc[gateway]) {
          acc[gateway] = {
            gateway_name: gateway,
            revenue: 0,
            transaction_count: 0,
            successful: 0,
            total_amount: 0,
          };
        }
        acc[gateway].revenue += p.amount || 0;
        acc[gateway].transaction_count += 1;
        if (p.status === 'completed') acc[gateway].successful += 1;
        acc[gateway].total_amount += p.amount || 0;
        return acc;
      }, {} as Record<string, any>);

      interface GatewayStats extends GatewayMetrics {
        successful: number;
        total_amount: number;
      }
      
      const gatewayMetrics: GatewayMetrics[] = Object.values(byGateway).map((g) => {
        const stats = g as GatewayStats;
        return {
          gateway_name: stats.gateway_name,
          revenue: stats.revenue,
          transaction_count: stats.transaction_count,
          success_rate: (stats.successful / stats.transaction_count) * 100,
          avg_transaction_value: stats.total_amount / stats.transaction_count,
        };
      });

      // Group by date for trend
      const byDate = payments.reduce((acc, p) => {
        const date = new Date(p.payment_date).toISOString().split('T')[0];
        if (!acc[date]) {
          acc[date] = { date, revenue: 0, transactions: 0 };
        }
        if (p.status === 'completed') {
          acc[date].revenue += p.amount || 0;
          acc[date].transactions += 1;
        }
        return acc;
      }, {} as Record<string, PaymentTrend>);

      const trend = Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date));

      return {
        total_revenue: totalRevenue,
        total_transactions: payments.length,
        success_rate: (successfulPayments.length / payments.length) * 100,
        failed_transactions: failedPayments.length,
        by_gateway: gatewayMetrics,
        trend,
      } as PaymentMetrics;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
