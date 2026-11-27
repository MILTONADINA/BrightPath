import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const financialMocks = vi.hoisted(() => ({
  fetchSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchAllSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchPlatformSubscriptionInvoicePage: vi.fn().mockResolvedValue({
    data: [],
    meta: { total: 0, page: 1, limit: 100, hasMore: false },
    totals: { paid: [], pending: [], overdue: [] },
  }),
  updatePlatformSubscriptionInvoice: vi.fn().mockResolvedValue(undefined),
  fetchSubscriptionPayments: vi.fn().mockResolvedValue([]),
  fetchSubscriptionInvoicePage: vi.fn(),
  fetchSubscriptionPaymentPage: vi.fn(),
  fetchSubscriptionBillingSummary: vi.fn(),
  fetchBillingHistory: vi.fn().mockResolvedValue([]),
  generateSubscriptionInvoice: vi.fn().mockResolvedValue({ invoiceId: 'inv1' }),
  recordSubscriptionPayment: vi.fn().mockResolvedValue({ paymentId: 'pay1' }),
  cancelSubscriptionInvoice: vi.fn().mockResolvedValue(undefined),
  updateSubscriptionInvoice: vi.fn().mockResolvedValue(undefined),
  fetchOrganizationBillingContact: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/lib/api/financial', () => financialMocks);

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', email: 'u1@test.com', full_name: 'User One' },
    user: { id: 'u1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@/lib/rate-limiter', () => ({
  paymentRateLimiter: {
    isAllowed: vi.fn().mockResolvedValue({ allowed: true, resetAt: new Date() }),
  },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
  logPaymentProcessing: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/database/transactions', () => ({
  checkIdempotency: vi.fn().mockResolvedValue({ executed: false, result: null }),
  recordIdempotency: vi.fn().mockResolvedValue(undefined),
}));

import { useSubscriptionBilling, usePlatformInvoices } from '@/hooks/useSubscriptionBilling';
import { waitFor } from '@testing-library/react';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSubscriptionBilling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    financialMocks.fetchSubscriptionInvoicePage.mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null },
    });
    financialMocks.fetchSubscriptionPaymentPage.mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null },
    });
    financialMocks.fetchSubscriptionBillingSummary.mockResolvedValue({
      totalInvoices: 0,
      paidInvoices: 0,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [],
    });
    financialMocks.fetchBillingHistory.mockResolvedValue([]);
  });

  it('returns invoices, payments, billingHistory and isLoading', () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    expect(result.current).toHaveProperty('invoices');
    expect(result.current).toHaveProperty('payments');
    expect(result.current).toHaveProperty('billingHistory');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('exposes invoice, payment, and billing-history query failures', async () => {
    financialMocks.fetchSubscriptionInvoicePage.mockRejectedValueOnce(new Error('invoice read failed'));
    financialMocks.fetchSubscriptionPaymentPage.mockRejectedValueOnce(new Error('payment read failed'));
    financialMocks.fetchBillingHistory.mockRejectedValueOnce(new Error('history read failed'));

    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });

    await waitFor(() => expect(result.current.invoiceError).toBeInstanceOf(Error));
    expect((result.current.invoiceError as Error).message).toBe('invoice read failed');
    expect((result.current.paymentError as Error).message).toBe('payment read failed');
    expect((result.current.billingHistoryError as Error).message).toBe('history read failed');
    expect(result.current.error).toBe(result.current.invoiceError);
  });

  it('loads older invoice rows only through the advancing server cursor', async () => {
    financialMocks.fetchSubscriptionInvoicePage
      .mockResolvedValueOnce({
        data: [{ id: 'new-invoice' }],
        meta: { total: 2, limit: 20, hasMore: true, nextCursor: 'invoice-cursor' },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'old-invoice' }],
        meta: { total: 2, limit: 20, hasMore: false, nextCursor: null },
      });
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });

    await waitFor(() => expect(result.current.invoices).toEqual([{ id: 'new-invoice' }]));
    expect(result.current.invoiceTotal).toBe(2);
    expect(result.current.hasMoreInvoices).toBe(true);
    await act(async () => {
      await result.current.loadMoreInvoices();
    });
    await waitFor(() =>
      expect(result.current.invoices).toEqual([
        { id: 'new-invoice' },
        { id: 'old-invoice' },
      ]),
    );
    expect(financialMocks.fetchSubscriptionInvoicePage).toHaveBeenNthCalledWith(
      2,
      'invoice-cursor',
      20,
    );
  });

  it('exposes the authoritative summary and payment total independently of loaded rows', async () => {
    financialMocks.fetchSubscriptionPaymentPage.mockResolvedValueOnce({
      data: [{ id: 'visible-payment' }],
      meta: { total: 650, limit: 20, hasMore: true, nextCursor: 'payment-cursor' },
    });
    financialMocks.fetchSubscriptionBillingSummary.mockResolvedValueOnce({
      totalInvoices: 700,
      paidInvoices: 500,
      pendingInvoices: 100,
      overdueInvoices: 100,
      amountsByCurrency: [{
        currency: 'KES',
        totalRevenue: '12345.67',
        thisMonthRevenue: '100.00',
        pendingAmount: '50.00',
      }],
    });
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });

    await waitFor(() => expect(result.current.paymentTotal).toBe(650));
    expect(result.current.payments).toEqual([{ id: 'visible-payment' }]);
    expect(result.current.summary?.totalInvoices).toBe(700);
  });

  it('returns mutation objects for generateInvoice, recordPayment, cancelInvoice, updateInvoice', () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    expect(result.current).toHaveProperty('generateInvoice');
    expect(result.current).toHaveProperty('recordPayment');
    expect(result.current).toHaveProperty('cancelInvoice');
    expect(result.current).toHaveProperty('updateInvoice');
  });

  it('generateInvoice has mutate function', () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    expect(result.current.generateInvoice).toHaveProperty('mutate');
  });

  it('recordPayment has mutate function', () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    expect(result.current.recordPayment).toHaveProperty('mutate');
  });

  it('cancelInvoice has mutate function', () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    expect(result.current.cancelInvoice).toHaveProperty('mutate');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('generateInvoice calls the API client with (tenantId, { amount, description, due_date })', async () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    await result.current.generateInvoice.mutateAsync({
      tenantId: 't1',
      amount: '500.00',
      description: 'June subscription',
      due_date: '2026-07-15',
      clientRequestId: '11111111-1111-4111-8111-111111111111',
    });
    expect(financialMocks.generateSubscriptionInvoice).toHaveBeenCalledWith('t1', {
      amount: '500.00',
      description: 'June subscription',
      due_date: '2026-07-15',
      clientRequestId: '11111111-1111-4111-8111-111111111111',
    });
  });

  it('recordPayment calls the API client with (invoiceId, { amount, method, transactionId })', async () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    await result.current.recordPayment.mutateAsync({
      invoiceId: 'inv1',
      amount: '250.00',
      method: 'bank_transfer',
      transactionId: 'TXN-9',
    });
    expect(financialMocks.recordSubscriptionPayment).toHaveBeenCalledWith('inv1', {
      amount: '250.00',
      method: 'bank_transfer',
      transactionId: 'TXN-9',
    });
    // RecordSubscriptionPaymentDto.amount is @IsExactMoney: the hook must not
    // hand the API client a JSON number.
    const [, body] = financialMocks.recordSubscriptionPayment.mock.calls[0] as [
      string,
      { amount: unknown },
    ];
    expect(typeof body.amount).toBe('string');
  });

  it('invalidates both paged and complete ledgers after recording a payment', async () => {
    const invalidate = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });

    await result.current.recordPayment.mutateAsync({
      invoiceId: 'inv1',
      amount: '250.00',
      method: 'bank_transfer',
      transactionId: 'TXN-CACHE',
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['subscription-invoices'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['subscription-payments'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['subscription-invoices-complete'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['subscription-payments-complete'] });
    invalidate.mockRestore();
  });

  it('recordPayment forwards the typed text canonicalised, never a float', async () => {
    financialMocks.recordSubscriptionPayment.mockClear();
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    await result.current.recordPayment.mutateAsync({
      invoiceId: 'inv1',
      amount: '250.5',
      method: 'cash',
      transactionId: 'CASH-2',
    });
    expect(financialMocks.recordSubscriptionPayment).toHaveBeenCalledWith('inv1', {
      amount: '250.50',
      method: 'cash',
      transactionId: 'CASH-2',
    });
  });

  it('recordPayment rejects an amount it cannot send exactly', async () => {
    financialMocks.recordSubscriptionPayment.mockClear();
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    await expect(
      result.current.recordPayment.mutateAsync({
        invoiceId: 'inv1',
        amount: '10.005',
        method: 'cash',
        transactionId: 'CASH-3',
      })
    ).rejects.toThrow();
    await waitFor(() =>
      expect(financialMocks.recordSubscriptionPayment).not.toHaveBeenCalled()
    );
  });

  it('updateInvoice forwards only whitelisted DTO fields (status/due_date/notes)', async () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    await result.current.updateInvoice.mutateAsync({
      id: 'inv1',
      status: 'paid',
      due_date: '2026-08-01',
    });
    expect(financialMocks.updateSubscriptionInvoice).toHaveBeenCalledWith('inv1', {
      status: 'paid',
      due_date: '2026-08-01',
    });
  });

  it('recordPayment rejects a non-positive amount before hitting the API', async () => {
    financialMocks.recordSubscriptionPayment.mockClear();
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    await expect(
      result.current.recordPayment.mutateAsync({
        invoiceId: 'inv1',
        amount: '0.00',
        method: 'cash',
        transactionId: 'CASH-4',
      })
    ).rejects.toThrow();
    await waitFor(() =>
      expect(financialMocks.recordSubscriptionPayment).not.toHaveBeenCalled()
    );
  });
});

describe('usePlatformInvoices', () => {
  it('reads the requested platform page and exposes the platform mutation', async () => {
    const { result } = renderHook(() => usePlatformInvoices(3), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('updateInvoice');
    await waitFor(() =>
      expect(financialMocks.fetchPlatformSubscriptionInvoicePage).toHaveBeenCalledWith(3, 100),
    );
    await result.current.updateInvoice.mutateAsync({
      id: 'invoice-1',
      status: 'cancelled',
      due_date: '2026-09-10',
    });
    expect(financialMocks.updatePlatformSubscriptionInvoice).toHaveBeenCalledWith(
      'invoice-1',
      { status: 'cancelled', due_date: '2026-09-10' },
    );
  });
});
