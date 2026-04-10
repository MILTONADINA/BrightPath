import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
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
    tenantId: 't1',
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
