import { normalizeExactMoney } from '../../exact-money';
import type { NetworkAnalytics } from './core-types';

export function decodeNetworkAnalytics(data: unknown): NetworkAnalytics {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid network analytics response');
  }
  const row = data as Record<string, unknown>;
  if (
    row.total_revenue_month !== undefined &&
    (typeof row.total_revenue_month !== 'string' ||
      normalizeExactMoney(row.total_revenue_month) !== row.total_revenue_month)
  ) {
    throw new Error('Invalid network analytics revenue response');
  }
  return row as unknown as NetworkAnalytics;
}
