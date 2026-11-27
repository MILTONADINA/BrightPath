import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import * as financialApi from '@/lib/api/financial';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  initiateAirtelPayment: vi.fn().mockResolvedValue({ success: true }),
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
import { logAuditEvent } from '@/lib/audit/auditLogger';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import { toast } from 'sonner';

vi.mock('@/lib/config', () => ({
  getConfig: vi.fn().mockReturnValue({
    payment: { mpesa: { pollInterval: 3000 } },
  }),
}));

vi.mock('@/lib/error-utils', () => ({
  getErrorMessage: vi.fn((e: unknown) =>
    e instanceof Error ? e.message : String(e)
  ),
}));

import {
  useInitiateAirtelPayment,
  useAirtelPaymentStatus,
} from '@/hooks/useAirtelMoney';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useInitiateAirtelPayment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useInitiateAirtelPayment(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('forwards (invoiceId, phone, amount, reference) to the Airtel API client', async () => {
    const { result } = renderHook(() => useInitiateAirtelPayment(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({
        invoiceId: 'inv-2',
        phoneNumber: '256750000000',
        // INV-MONEY-002: the hook carries an exact decimal string.
        amount: '4200.00',
      });
    });
    await waitFor(() => expect(financialApi.initiateAirtelPayment).toHaveBeenCalled());
    const call = (financialApi.initiateAirtelPayment as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[0]).toBe('inv-2'); // invoiceId
    expect(call[1]).toBe('256750000000'); // phone
    expect(call[2]).toBe('4200.00'); // amount = invoice balance, exact decimal string
    expect(typeof call[3]).toBe('string'); // reference (idempotency key)
    expect(call[3]).toContain('airtel-inv-2-');
    expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
      details: expect.not.objectContaining({ currency: expect.anything() }),
    }));
  });
});

describe('useAirtelPaymentStatus', () => {
  it('returns query result for a valid paymentId', () => {
    const { result } = renderHook(() => useAirtelPaymentStatus('pay1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when paymentId is null', () => {
    const { result } = renderHook(() => useAirtelPaymentStatus(null), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

// The backend answers 200 with { success: false, error_message } on a domain
// failure — "Gateway not configured", "Invalid amount", "Payment already
// pending for invoice" — so react-query's onError never runs. The hook read
// `data.error`, which the envelope has never carried, so the operator saw
// nothing at all: no toast, no error state, and a payment that never started.
describe('airtel initiation failure is never silent', () => {
  beforeEach(() => {
    // The suite shares module-level mocks; clear so "not called" means this test.
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });

  it('REGRESSION: surfaces the backend error_message', async () => {
    (financialApi.initiateAirtelPayment as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: false,
      status: 'failed',
      error_message: 'Payment already pending for invoice',
    });
    const { result } = renderHook(() => useInitiateAirtelPayment(), { wrapper });
    await act(async () => {
      result.current.mutate({ invoiceId: 'inv-9', phoneNumber: '256750000000', amount: '100.00' });
    });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Payment already pending for invoice'),
    );
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('still reports failure when the envelope carries no message', async () => {
    (financialApi.initiateAirtelPayment as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: false,
      status: 'failed',
    });
    const { result } = renderHook(() => useInitiateAirtelPayment(), { wrapper });
    await act(async () => {
      result.current.mutate({ invoiceId: 'inv-9', phoneNumber: '256750000000', amount: '100.00' });
    });
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Payment request failed. Please try again.',
      ),
    );
  });
});
