/**
 * Financial API — Payment analytics
 */

import { backendApi } from '../backend-api-client';

export interface PaymentAnalytics {
  total_collected: number;
  total_pending: number;
  total_overdue: number;
  collection_rate: number;
  avg_payment_time_days: number;
  payment_method_breakdown: Array<{
    method: string;
    amount: number;
    count: number;
  }>;
}

export async function fetchPaymentAnalytics(): Promise<PaymentAnalytics> {
  const { data } = await backendApi.get<PaymentAnalytics>(
    '/finance/analytics/payments',
  );
  return data;
}
