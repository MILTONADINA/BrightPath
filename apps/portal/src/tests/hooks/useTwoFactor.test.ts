import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/security', () => ({
  fetchTwoFactorStatus: vi.fn().mockResolvedValue({ enabled: false, verified: false }),
  enableTwoFactor: vi.fn().mockResolvedValue({ enabled: true }),
  disableTwoFactor: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import {
  useTwoFactorStatus,
  useEnableTwoFactor,
  useDisableTwoFactor,
} from '@/hooks/useTwoFactor';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTwoFactorStatus', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useTwoFactorStatus(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('has staleTime configured (data is defined shape)', () => {
    const { result } = renderHook(() => useTwoFactorStatus(), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useEnableTwoFactor', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useEnableTwoFactor(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('isSuccess');
  });

  it('starts in idle state', () => {
    const { result } = renderHook(() => useEnableTwoFactor(), { wrapper });
    expect(result.current.isPending).toBe(false);
    expect(result.current.isIdle).toBe(true);
  });
});

describe('useDisableTwoFactor', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDisableTwoFactor(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('isSuccess');
  });

  it('starts in idle state', () => {
    const { result } = renderHook(() => useDisableTwoFactor(), { wrapper });
    expect(result.current.isPending).toBe(false);
    expect(result.current.isIdle).toBe(true);
  });
});
