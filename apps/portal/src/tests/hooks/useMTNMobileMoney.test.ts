import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import * as financialApi from '@/lib/api/financial';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  initiateMTNPayment: vi.fn().mockResolvedValue({ success: true, referenceId: 'ref1' }),
  getPaymentById: vi.fn().mockResolvedValue({ id: 'pay1', status: 'completed' }),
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
import { toast } from 'sonner';

vi.mock('@/lib/config', () => ({
  getConfig: vi.fn().mockReturnValue({
    payment: { mpesa: { pollInterval: 3000 } },
  }),
}));

vi.mock('@/lib/error-utils', () => ({
  getErrorMessage: vi.fn((e: unknown) => (e instanceof Error ? e.message : String(e))),
}));

import { useInitiateMTNPayment, useMTNPaymentStatus } from '@/hooks/useMTNMobileMoney';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useInitiateMTNPayment', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useInitiateMTNPayment(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('forwards (invoiceId, phone, amount, reference) to the MTN API client', async () => {
    const { result } = renderHook(() => useInitiateMTNPayment(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        invoiceId: 'inv-1',
        phoneNumber: '256700000000',
        // INV-MONEY-002: the hook carries an exact decimal string.
        amount: '7500.00',
        currency: 'USD',
      });
    });
    await waitFor(() => expect(financialApi.initiateMTNPayment).toHaveBeenCalled());
    const call = (financialApi.initiateMTNPayment as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[0]).toBe('inv-1'); // invoiceId
    expect(call[1]).toBe('256700000000'); // phone
    expect(call[2]).toBe('7500.00'); // amount = invoice balance, exact decimal string
    expect(typeof call[3]).toBe('string'); // reference (idempotency key)
    expect(call[3]).toContain('mtn-inv-1-');
  });

  it('rejects an initiation whose invoice currency is absent', async () => {
    vi.mocked(financialApi.initiateMTNPayment).mockClear();
    const { result } = renderHook(() => useInitiateMTNPayment(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({
        invoiceId: 'inv-1', phoneNumber: '256700000000', amount: '7500.00',
      } as never)).rejects.toThrow('Payment currency is required');
    });
    expect(financialApi.initiateMTNPayment).not.toHaveBeenCalled();
  });
});

describe('useMTNPaymentStatus', () => {
  it('returns query object for a valid paymentId', () => {
    const { result } = renderHook(() => useMTNPaymentStatus('pay1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when paymentId is null', () => {
    const { result } = renderHook(() => useMTNPaymentStatus(null), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

// The backend answers 200 with { success: false, error_message } on a domain
// failure — "Gateway not configured", "Invalid amount", "Payment already
// pending for invoice" — so react-query's onError never runs. The hook read
// `data.error`, which the envelope has never carried, so the operator saw
// nothing at all: no toast, no error state, and a payment that never started.
describe('mtn initiation failure is never silent', () => {
  beforeEach(() => {
    // The suite shares module-level mocks; clear so "not called" means this test.
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });

  it('REGRESSION: surfaces the backend error_message', async () => {
    (financialApi.initiateMTNPayment as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: false,
      status: 'failed',
      error_message: 'Payment already pending for invoice',
    });
    const { result } = renderHook(() => useInitiateMTNPayment(), { wrapper });
    await act(async () => {
      result.current.mutate({ invoiceId: 'inv-9', phoneNumber: '256750000000', amount: '100.00', currency: 'USD' });
    });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Payment already pending for invoice'),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('still reports failure when the envelope carries no message', async () => {
    (financialApi.initiateMTNPayment as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: false,
      status: 'failed',
    });
    const { result } = renderHook(() => useInitiateMTNPayment(), { wrapper });
    await act(async () => {
      result.current.mutate({ invoiceId: 'inv-9', phoneNumber: '256750000000', amount: '100.00', currency: 'USD' });
    });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Payment request failed. Please try again.',
      ),
    );
  });
});
