import type { PaymentIssuesData, PlatformMetrics } from './dashboard';
import {
  requireArray,
  requireCurrencyBuckets,
  requireExactWireMoney,
  requireRecord,
} from './exact-response';

export function normalizePlatformMetrics(value: unknown): PlatformMetrics {
  const row = requireRecord(value, 'platform metrics response');
  return {
    ...row,
    total_revenue: requireExactWireMoney(row.total_revenue, 'total_revenue'),
    total_revenue_by_currency: requireCurrencyBuckets(
      row.total_revenue_by_currency,
      'total_revenue_by_currency',
    ),
    mrr: requireExactWireMoney(row.mrr, 'mrr'),
    arr: requireExactWireMoney(row.arr, 'arr'),
  } as unknown as PlatformMetrics;
}

export function normalizePaymentIssues(value: unknown): PaymentIssuesData[] {
  return requireArray(value, 'payment issues response').map((item, index) => {
    const field = `payment issues response[${index}]`;
    const row = requireRecord(item, field);
    return {
      ...row,
      amount: requireExactWireMoney(row.amount, `${field}.amount`),
    } as unknown as PaymentIssuesData;
  });
}
