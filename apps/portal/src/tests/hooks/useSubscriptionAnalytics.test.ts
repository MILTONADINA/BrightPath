import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

vi.mock('@/lib/api/financial', () => ({
  fetchMonthlyRevenueTrend: vi.fn().mockResolvedValue([]),
  fetchMRR: vi.fn().mockResolvedValue({ currency: 'USD', current_mrr: '50000.00', previous_mrr: '0.00', growth_percentage: 0 }),
  fetchAvgInvoice: vi.fn().mockResolvedValue({ currency: 'USD', average_amount: '1200.00', median_amount: '1200.00', total_invoices: 1 }),
  fetchCollectionRate: vi.fn().mockResolvedValue({ currency: 'USD', collection_rate: 88, total_invoiced: '100.00', total_collected: '88.00' }),
  fetchSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchSubscriptionPayments: vi.fn().mockResolvedValue([]),
  fetchPaymentMethodDistribution: vi.fn().mockResolvedValue([]),
  fetchAllPlanInstances: vi.fn().mockResolvedValue([]),
  fetchAllTenants: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    config: { locale: { timezone: 'Africa/Nairobi' } },
    availability: 'ready',
    isLoading: false,
    error: null,
  }),
}));

vi.mock('date-fns', async (importOriginal) => {
  const actual = await importOriginal<typeof import('date-fns')>();
  return { ...actual };
});

import { useSubscriptionAnalytics, useChurnAnalytics } from '@/hooks/useSubscriptionAnalytics';
import { calculateSubscriptionAnalytics } from '@/hooks/subscription-analytics-calculator';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

const tenantMonthDate = (monthOffset = 0) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  return new Date(Date.UTC(year, month - 1 + monthOffset, 2, 12)).toISOString();
};

describe('useSubscriptionAnalytics', () => {
  it('REGRESSION INV-TIME-001: assigns a boundary settlement to the tenant accounting month', () => {
    const payment = {
      id: 'nairobi-september', invoice_id: 'invoice-1', tenant_id: 't1', amount: '100.00', currency: 'USD',
      method: 'card', status: 'completed' as const, processed_at: '2026-08-31T21:30:00.000Z',
      created_at: '2026-08-31T21:30:00.000Z',
    };
    const now = new Date('2026-09-15T12:00:00.000Z');

    const nairobi = calculateSubscriptionAnalytics([], [payment], 'Africa/Nairobi', now);
    const utc = calculateSubscriptionAnalytics([], [payment], 'UTC', now);

    expect(nairobi.currentMonthCollections).toBe('100.00');
    expect(nairobi.revenueTrend.slice(-1)[0]).toMatchObject({ month: '2026-09', revenue: '100.00' });
    expect(utc.currentMonthCollections).toBe('0.00');
    expect(utc.revenueTrend.slice(-2)[0]).toMatchObject({ month: '2026-08', revenue: '100.00' });
  });

  it('returns expected analytics fields', () => {
    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });
    expect(result.current).toHaveProperty('revenueTrend');
    expect(result.current).toHaveProperty('currentMonthCollections');
    expect(result.current).toHaveProperty('totalCollections');
    expect(result.current).toHaveProperty('avgInvoice');
    expect(result.current).toHaveProperty('collectionRate');
    expect(result.current).toHaveProperty('paymentMethods');
  });

  it('keeps total collections as an exact decimal string', () => {
    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });
    expect(typeof result.current.totalCollections).toBe('string');
  });

  it('exposes error and isLoading so the dashboard can render error/loading states', () => {
    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('isLoading');
    // Starts pending (no data yet), no error.
    expect(result.current.isLoading).toBe(true);
    expect(result.current.error).toBeFalsy();
  });

  it('derives every money metric from subscription invoices and payments only', async () => {
    const paidThisMonth = tenantMonthDate();
    vi.mocked(financialApi.fetchMRR).mockClear();
    vi.mocked(financialApi.fetchAvgInvoice).mockClear();
    vi.mocked(financialApi.fetchCollectionRate).mockClear();
    vi.mocked(financialApi.fetchMonthlyRevenueTrend).mockClear();
    vi.mocked(financialApi.fetchSubscriptionInvoices).mockResolvedValueOnce([
      {
        id: 'sub-inv-1', tenant_id: 't1', amount: '100.00', currency: 'USD',
        status: 'paid', due_date: paidThisMonth,
      },
      {
        id: 'sub-inv-2', tenant_id: 't1', amount: '300.00', currency: 'USD',
        status: 'pending', due_date: paidThisMonth,
      },
    ]);
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([
      {
        id: 'sub-pay-1', invoice_id: 'sub-inv-1', tenant_id: 't1', amount: '100.00', currency: 'USD',
        method: 'card', status: 'completed', created_at: paidThisMonth,
      },
      {
        id: 'sub-pay-2', invoice_id: 'sub-inv-2', tenant_id: 't1', amount: '50.00', currency: 'USD',
        method: 'card', status: 'completed', created_at: paidThisMonth,
      },
    ]);
    vi.mocked(financialApi.fetchMRR).mockResolvedValueOnce({
      currency: 'USD',
      current_mrr: '100000.00',
      previous_mrr: '0.00',
      growth_percentage: 0,
    });

    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.currentMonthCollections).toBe('150.00');
    expect(result.current.totalCollections).toBe('150.00');
    expect(result.current.avgInvoice).toBe('200.00');
    expect(result.current.collectionRate).toBe(37.5);
    expect(result.current.currency).toBe('USD');
    expect(result.current.paymentMethods).toEqual([
      { method: 'card', amount: '150.00' },
    ]);
    expect(financialApi.fetchMRR).not.toHaveBeenCalled();
    expect(financialApi.fetchAvgInvoice).not.toHaveBeenCalled();
    expect(financialApi.fetchCollectionRate).not.toHaveBeenCalled();
    expect(financialApi.fetchMonthlyRevenueTrend).not.toHaveBeenCalled();
  });

  it('keeps historical cash in total collections without adding it to this month', async () => {
    const thisMonth = tenantMonthDate();
    const priorMonth = tenantMonthDate(-1);
    vi.mocked(financialApi.fetchSubscriptionInvoices).mockResolvedValueOnce([]);
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([
      {
        id: 'current-payment', invoice_id: 'current-invoice', tenant_id: 't1',
        amount: '100.00', currency: 'USD', method: 'card', status: 'completed',
        created_at: priorMonth, processed_at: thisMonth,
      },
      {
        id: 'prior-payment', invoice_id: 'prior-invoice', tenant_id: 't1',
        amount: '200.00', currency: 'USD', method: 'card', status: 'completed',
        created_at: thisMonth, processed_at: priorMonth,
      },
    ]);

    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.currentMonthCollections).toBe('100.00');
    expect(result.current.totalCollections).toBe('300.00');
    expect(result.current.revenueTrend?.slice(-1)[0]).toMatchObject({
      revenue: '100.00',
      paid_count: 1,
    });
  });

  it('preserves legacy paid invoices that predate subscription payment rows', async () => {
    const paidThisMonth = tenantMonthDate();
    vi.mocked(financialApi.fetchSubscriptionInvoices).mockResolvedValueOnce([
      {
        id: 'legacy-paid', tenant_id: 't1', amount: '100.00', currency: 'USD',
        status: 'paid', due_date: paidThisMonth, paid_date: paidThisMonth,
      },
    ]);
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([]);

    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.revenueTrend).toHaveLength(6);
    expect(result.current.revenueTrend?.slice(-1)[0]).toMatchObject({
      revenue: '100.00',
      paid_count: 1,
    });
    expect(result.current.currentMonthCollections).toBe('100.00');
    expect(result.current.totalCollections).toBe('100.00');
    expect(result.current.collectionRate).toBe(100);
    expect(result.current.paymentMethods).toEqual([
      { method: 'unknown', amount: '100.00' },
    ]);
  });

  it('does not add invoice face value when a completed payment already exists', async () => {
    const now = new Date().toISOString();
    vi.mocked(financialApi.fetchSubscriptionInvoices).mockResolvedValueOnce([
      {
        id: 'refunded-paid', tenant_id: 't1', amount: '100.00', currency: 'USD',
        status: 'paid', due_date: now, paid_date: now,
      },
    ]);
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([
      {
        id: 'net-capture', invoice_id: 'refunded-paid', tenant_id: 't1', amount: '80.00', currency: 'USD',
        method: 'card', status: 'completed', created_at: now,
      },
    ]);

    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.totalCollections).toBe('80.00');
    expect(result.current.paymentMethods).toEqual([{ method: 'card', amount: '80.00' }]);
  });

  it('surfaces subscription-ledger errors and clears isLoading', async () => {
    vi.mocked(financialApi.fetchSubscriptionInvoices).mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useSubscriptionAnalytics(), { wrapper });
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.isLoading).toBe(false);
    expect((result.current.error as Error).message).toBe('boom');
  });
});

describe('useChurnAnalytics', () => {
  it('returns subscriptions, tenants, and isLoading', () => {
    const { result } = renderHook(() => useChurnAnalytics(), { wrapper });
    expect(result.current).toHaveProperty('subscriptions');
    expect(result.current).toHaveProperty('tenants');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('retry');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useChurnAnalytics(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('surfaces either churn query failure instead of rendering truthful zeroes', async () => {
    vi.mocked(financialApi.fetchAllTenants).mockRejectedValueOnce(
      new Error('tenant catalog unavailable'),
    );
    const { result } = renderHook(() => useChurnAnalytics(), { wrapper });
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect((result.current.error as Error).message).toBe(
      'tenant catalog unavailable',
    );
    expect(result.current.isLoading).toBe(false);
  });
});
