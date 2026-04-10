import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  fetchSubscriptionInvoices: vi.fn().mockResolvedValue([]),
  fetchSubscriptionPayments: vi.fn().mockResolvedValue([]),
  fetchBillingHistory: vi.fn().mockResolvedValue([]),
  generateSubscriptionInvoice: vi.fn().mockResolvedValue({ id: 'inv1' }),
  recordSubscriptionPayment: vi.fn().mockResolvedValue({ id: 'pay1' }),
  cancelSubscriptionInvoice: vi.fn().mockResolvedValue({ id: 'inv1' }),
  updateSubscriptionInvoice: vi.fn().mockResolvedValue({ id: 'inv1' }),
  fetchOrganizationBillingContact: vi.fn().mockResolvedValue(null),
}));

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
});

describe('usePlatformInvoices', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => usePlatformInvoices(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});
