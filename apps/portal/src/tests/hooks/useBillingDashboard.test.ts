import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';

vi.mock('@/lib/api/financial', () => ({
  fetchAllSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchSubscriptionPayments: vi.fn().mockResolvedValue([]),
  fetchRecentSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchUpcomingDueInvoices: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useBillingDashboard } from '@/hooks/useBillingDashboard';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBillingDashboard', () => {
  it('returns stats, recentActivity, upcomingDue, isLoading, and error', () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('stats');
    expect(result.current).toHaveProperty('recentActivity');
    expect(result.current).toHaveProperty('upcomingDue');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
  });

  it('surfaces a query error so the page ErrorState branch is reachable', async () => {
    vi.mocked(financialApi.fetchAllSubscriptionInvoices).mockRejectedValueOnce(
      new Error('boom')
    );
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect((result.current.error as Error).message).toBe('boom');
  });

  it('fails closed when a backend-capped ledger may be truncated', async () => {
    const invoices = Array.from({ length: 500 }, (_, index) => ({
      id: `invoice-${index}`,
      tenant_id: 't1',
      amount: 1,
      currency: 'USD',
      status: 'pending' as const,
      due_date: new Date().toISOString(),
    }));
    expect(invoices).toHaveLength(500);
    vi.mocked(financialApi.fetchAllSubscriptionInvoices).mockResolvedValueOnce(
      invoices,
    );
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([]);

    const { result } = renderHook(() => useBillingDashboard(), { wrapper });

    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect((result.current.error as Error).message).toBe(
      'Billing dashboard requires a complete ledger response',
    );
    expect(result.current.stats).toBeUndefined();
  });

  it('still computes a complete ledger below the backend cap', async () => {
    const invoices = Array.from({ length: 499 }, (_, index) => ({
      id: `invoice-${index}`,
      tenant_id: 't1',
      amount: 1,
      currency: 'USD',
      status: 'pending' as const,
      due_date: new Date().toISOString(),
    }));
    expect(invoices).toHaveLength(499);
    vi.mocked(financialApi.fetchAllSubscriptionInvoices).mockResolvedValueOnce(
      invoices,
    );
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([]);

    const { result } = renderHook(() => useBillingDashboard(), { wrapper });

    await waitFor(() => expect(result.current.stats).toBeDefined());
    expect(result.current.error).toBeNull();
    expect(result.current.stats?.totalInvoices).toBe(499);
  });

  it('calls the invoice endpoints with the row count / day window only', async () => {
    // Regression: the hook passed (tenant_id, profile_id, 10) / (tenant_id,
    // profile_id, 7, 5). The helpers take only (limit) / (days), so the tenant
    // UUID was sent as ?limit and ?days and the backend parseInt'd it — "Last 10
    // invoices" showed an arbitrary number of rows and "Due in next 7 days"
    // queried an arbitrary window.
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    await waitFor(() =>
      expect(financialApi.fetchRecentSubscriptionInvoices).toHaveBeenCalled()
    );
    await waitFor(() =>
      expect(financialApi.fetchUpcomingDueInvoices).toHaveBeenCalled()
    );
    expect(financialApi.fetchRecentSubscriptionInvoices).toHaveBeenCalledWith(10);
    expect(financialApi.fetchUpcomingDueInvoices).toHaveBeenCalledWith(7);
    expect(financialApi.fetchAllSubscriptionInvoices).toHaveBeenCalledWith();
    expect(result.current).toBeDefined();
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('recentActivity is undefined or array initially', () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    const { recentActivity } = result.current;
    expect(recentActivity === undefined || Array.isArray(recentActivity)).toBe(true);
  });

  it('upcomingDue is undefined or array initially', () => {
    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    const { upcomingDue } = result.current;
    expect(upcomingDue === undefined || Array.isArray(upcomingDue)).toBe(true);
  });

  it('reports net collected revenue and reopened receivable after a partial refund', async () => {
    const now = new Date().toISOString();
    vi.mocked(financialApi.fetchAllSubscriptionInvoices).mockResolvedValueOnce([
      {
        id: 'invoice-1',
        tenant_id: 't1',
        amount: 500,
        currency: 'USD',
        status: 'partial',
        due_date: now,
      },
    ] as any);
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([
      {
        id: 'payment-1',
        invoice_id: 'invoice-1',
        tenant_id: 't1',
        amount: 400,
        method: 'stripe',
        status: 'completed',
        created_at: now,
      },
    ]);

    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    await waitFor(() => expect(result.current.stats).toBeDefined());

    expect(result.current.stats?.amountsByCurrency).toEqual([{
      currency: 'USD',
      totalRevenue: 400,
      thisMonthRevenue: 400,
      pendingAmount: 100,
    }]);
    expect(financialApi.fetchSubscriptionPayments).toHaveBeenCalledWith();
  });

  it('assigns collected cash to the payment month instead of the invoice due month', async () => {
    const now = new Date();
    const thisMonth = new Date(
      now.getFullYear(), now.getMonth(), 2, 12,
    ).toISOString();
    const priorMonth = new Date(
      now.getFullYear(), now.getMonth() - 1, 2, 12,
    ).toISOString();
    vi.mocked(financialApi.fetchAllSubscriptionInvoices).mockResolvedValueOnce([
      {
        id: 'paid-now', tenant_id: 't1', amount: 100, currency: 'USD',
        status: 'partial', due_date: priorMonth,
      },
      {
        id: 'paid-before', tenant_id: 't1', amount: 200, currency: 'USD',
        status: 'partial', due_date: thisMonth,
      },
    ] as any);
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([
      {
        id: 'current-payment', invoice_id: 'paid-now', tenant_id: 't1', amount: 100,
        method: 'stripe', status: 'completed',
        created_at: priorMonth, processed_at: thisMonth,
      },
      {
        id: 'prior-payment', invoice_id: 'paid-before', tenant_id: 't1', amount: 200,
        method: 'stripe', status: 'completed',
        created_at: thisMonth, processed_at: priorMonth,
      },
    ]);

    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    await waitFor(() => expect(result.current.stats).toBeDefined());

    expect(result.current.stats?.amountsByCurrency).toHaveLength(1);
    expect(result.current.stats?.amountsByCurrency[0]).toMatchObject({
      totalRevenue: 300,
      thisMonthRevenue: 100,
    });
  });

  it('uses paid_date for legacy paid invoices without payment rows', async () => {
    const now = new Date();
    const thisMonth = new Date(
      now.getFullYear(), now.getMonth(), 2, 12,
    ).toISOString();
    const priorMonth = new Date(
      now.getFullYear(), now.getMonth() - 1, 2, 12,
    ).toISOString();
    vi.mocked(financialApi.fetchAllSubscriptionInvoices).mockResolvedValueOnce([
      {
        id: 'legacy-paid', tenant_id: 't1', amount: 75, currency: 'USD',
        status: 'paid', due_date: priorMonth, paid_date: thisMonth,
      },
    ] as any);
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([]);

    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    await waitFor(() => expect(result.current.stats).toBeDefined());

    expect(result.current.stats?.amountsByCurrency).toEqual([{
      currency: 'USD', totalRevenue: 75, thisMonthRevenue: 75, pendingAmount: 0,
    }]);
  });

  it('keeps subscription totals separated by invoice currency', async () => {
    const now = new Date().toISOString();
    vi.mocked(financialApi.fetchAllSubscriptionInvoices).mockResolvedValueOnce([
      {
        id: 'usd-invoice',
        tenant_id: 't1',
        amount: 500,
        currency: 'USD',
        status: 'partial',
        due_date: now,
      },
      {
        id: 'kes-invoice',
        tenant_id: 't1',
        amount: 1000,
        currency: 'KES',
        status: 'pending',
        due_date: now,
      },
    ] as any);
    vi.mocked(financialApi.fetchSubscriptionPayments).mockResolvedValueOnce([
      {
        id: 'usd-payment',
        invoice_id: 'usd-invoice',
        tenant_id: 't1',
        amount: 400,
        method: 'stripe',
        status: 'completed',
        created_at: now,
      },
    ]);

    const { result } = renderHook(() => useBillingDashboard(), { wrapper });
    await waitFor(() => expect(result.current.stats).toBeDefined());

    expect(result.current.stats?.amountsByCurrency).toEqual([
      {
        currency: 'KES',
        totalRevenue: 0,
        thisMonthRevenue: 0,
        pendingAmount: 1000,
      },
      {
        currency: 'USD',
        totalRevenue: 400,
        thisMonthRevenue: 400,
        pendingAmount: 100,
      },
    ]);
  });
});
