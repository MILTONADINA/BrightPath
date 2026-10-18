import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

import { backendApi } from '@/lib/api/backend-api-client';
import {
  fetchMrrData,
  fetchMonthlyRevenue,
  fetchOutstandingInvoices,
  fetchPaymentIssues,
  fetchPlanCatalog,
  fetchPlatformDashboardMetrics,
  fetchPlatformMetrics,
  fetchPlatformRevenue,
  fetchSubscriptionPlans,
  fetchTenantAnalyticsComparison,
} from '@/lib/api/platform';
import {
  fetchLatestCurrencyRates,
  saveCurrencyRate,
} from '@/lib/api/platform/currency-rates';

const get = vi.mocked(backendApi.get);
const put = vi.mocked(backendApi.put);
const huge = '90071992547409.91';

describe('platform exact-money response contract', () => {
  beforeEach(() => vi.clearAllMocks());

  it('preserves MRR/ARR beyond the safe IEEE range', async () => {
    get.mockResolvedValue({ data: {
      current_mrr: huge, previous_mrr: '1.00', projected_arr: huge,
      growth_rate: 1,
    } });
    const result = await fetchMrrData();
    expect(result.current_mrr).toBe(huge);
    expect(result.projected_arr).toBe(huge);
  });

  it('rejects numeric MRR instead of normalizing it', async () => {
    get.mockResolvedValue({ data: {
      current_mrr: 1, previous_mrr: '1.00', projected_arr: '12.00',
      growth_rate: 0,
    } });
    await expect(fetchMrrData()).rejects.toThrow('current_mrr');
  });

  it('validates monthly totals, deltas, and native buckets', async () => {
    get.mockResolvedValue({ data: [{
      month: '2026-08', revenue: huge, new_revenue: '1.00',
      churned_revenue: '0.00', currency: 'KES', mixedCurrency: false,
      unconvertedCurrencies: [],
      byCurrency: [{ currency: 'KES', revenue: huge }],
    }] });
    expect((await fetchMonthlyRevenue())[0].revenue).toBe(huge);

    get.mockResolvedValue({ data: [{
      month: '2026-08', revenue: '1.00', new_revenue: '1.00',
      churned_revenue: '0.00', currency: 'KES', mixedCurrency: false,
      unconvertedCurrencies: [],
      byCurrency: [{ currency: 'KES', revenue: 1 }],
    }] });
    await expect(fetchMonthlyRevenue()).rejects.toThrow('byCurrency');
  });

  it('rejects numeric outstanding balances and failed-payment amounts', async () => {
    get.mockResolvedValueOnce({ data: [{
      tenant_id: 't1', tenant_name: 'School', amount: 10, currency: 'USD',
      byCurrency: [], mixedCurrency: false, unconvertedCurrencies: [],
      due_date: '2026-08-01', days_overdue: 1, invoice_count: 1,
    }] });
    await expect(fetchOutstandingInvoices()).rejects.toThrow('amount');

    get.mockResolvedValueOnce({ data: [{
      tenant_id: 't1', tenant_name: 'School', issue_type: 'failed', amount: 10,
      currency: 'USD', due_date: '2026-08-01',
    }] });
    await expect(fetchPaymentIssues()).rejects.toThrow('amount');
  });

  it('validates both platform metric endpoints', async () => {
    get.mockResolvedValueOnce({ data: {
      total_tenants: 1, active_tenants: 1, total_students: 1, total_staff: 1,
      total_revenue: huge, total_revenue_currency: 'KES',
      total_revenue_by_currency: [{ currency: 'KES', revenue: huge }],
      total_revenue_unconverted_currencies: [], mrr: '1.00', arr: '12.00',
      churn_rate: null, growth_rate: null,
    } });
    expect((await fetchPlatformMetrics()).total_revenue).toBe(huge);

    get.mockResolvedValueOnce({ data: {
      totalTenants: 1, activeSubscriptions: 1, totalActiveUsers: 1,
      totalStudentsManaged: 1, revenueThisMonth: 1, revenueCurrency: 'KES',
      revenueByCurrency: [], revenueMixedCurrency: false,
      revenueUnconvertedCurrencies: [],
    } });
    await expect(fetchPlatformDashboardMetrics()).rejects.toThrow(
      'revenueThisMonth',
    );
  });

  it('validates range revenue and tenant-comparison buckets', async () => {
    get.mockResolvedValueOnce({ data: {
      revenue: huge, currency: 'KES',
      byCurrency: [{ currency: 'KES', revenue: huge }],
      mixedCurrency: false, unconvertedCurrencies: [],
    } });
    expect((await fetchPlatformRevenue('2026-01-01', '2026-08-31')).revenue)
      .toBe(huge);

    get.mockResolvedValueOnce({ data: [{
      id: 't1', name: 'School', level: 'k12', students: 1, staff: 1,
      revenue: 1, revenueCurrency: 'KES', revenueByCurrency: [],
      revenueUnconvertedCurrencies: [], engagement: 50,
    }] });
    await expect(fetchTenantAnalyticsComparison()).rejects.toThrow('revenue');
  });

  it('rejects numeric plan prices on both plan read surfaces', async () => {
    get.mockResolvedValueOnce({ data: [{
      id: 'p1', name: 'Basic', pricing: { monthly: 10, annual: '100.00' },
    }] });
    await expect(fetchPlanCatalog()).rejects.toThrow('monthly price');

    get.mockResolvedValueOnce({ data: [{ id: 'p1', price: 10 }] });
    await expect(fetchSubscriptionPlans()).rejects.toThrow('price');
  });

  it('keeps six-place FX rates as strings on reads and writes', async () => {
    get.mockResolvedValue({ data: [{
      from: 'NGN', to: 'KES', rate: '0.083600', effective_date: '2026-08-01',
    }] });
    expect((await fetchLatestCurrencyRates('KES'))[0].rate).toBe('0.083600');

    put.mockResolvedValue({ data: {
      from: 'NGN', to: 'KES', rate: 0.0836, effective_date: '2026-08-01',
    } });
    await expect(saveCurrencyRate({
      from: 'NGN', to: 'KES', rate: '0.083600',
    })).rejects.toThrow('exact positive decimal rate');
  });
});
