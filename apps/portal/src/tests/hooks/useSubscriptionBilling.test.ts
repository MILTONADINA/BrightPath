import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const financialMocks = vi.hoisted(() => ({
  fetchSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchAllSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchSubscriptionPayments: vi.fn().mockResolvedValue([]),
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
  it('returns invoices, payments, billingHistory and isLoading', () => {
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    expect(result.current).toHaveProperty('invoices');
    expect(result.current).toHaveProperty('payments');
    expect(result.current).toHaveProperty('billingHistory');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('exposes invoice, payment, and billing-history query failures', async () => {
    financialMocks.fetchSubscriptionInvoices.mockRejectedValueOnce(new Error('invoice read failed'));
    financialMocks.fetchSubscriptionPayments.mockRejectedValueOnce(new Error('payment read failed'));
    financialMocks.fetchBillingHistory.mockRejectedValueOnce(new Error('history read failed'));

    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });

    await waitFor(() => expect(result.current.invoiceError).toBeInstanceOf(Error));
    expect((result.current.invoiceError as Error).message).toBe('invoice read failed');
    expect((result.current.paymentError as Error).message).toBe('payment read failed');
    expect((result.current.billingHistoryError as Error).message).toBe('history read failed');
    expect(result.current.error).toBe(result.current.invoiceError);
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
      tenantId: 't1', getCurrentTenantId: () => 't1',
      amount: '500.00',
      description: 'June subscription',
      due_date: '2026-07-15',
    });
    expect(financialMocks.generateSubscriptionInvoice).toHaveBeenCalledWith('t1', {
      amount: '500.00',
      description: 'June subscription',
      due_date: '2026-07-15',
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

  it('recordPayment forwards the typed text canonicalised, never a float', async () => {
    financialMocks.recordSubscriptionPayment.mockClear();
    const { result } = renderHook(() => useSubscriptionBilling(), { wrapper });
    await result.current.recordPayment.mutateAsync({
      invoiceId: 'inv1',
      amount: '250.5',
      method: 'cash',
    });
    expect(financialMocks.recordSubscriptionPayment).toHaveBeenCalledWith('inv1', {
      amount: '250.50',
      method: 'cash',
      transactionId: undefined,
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
      })
    ).rejects.toThrow();
    await waitFor(() =>
      expect(financialMocks.recordSubscriptionPayment).not.toHaveBeenCalled()
    );
  });
});

describe('usePlatformInvoices', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => usePlatformInvoices(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});
