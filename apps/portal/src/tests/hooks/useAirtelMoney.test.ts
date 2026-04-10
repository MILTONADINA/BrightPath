import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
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
