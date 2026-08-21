import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/financial', () => ({
  fetchBankAccounts: vi.fn().mockResolvedValue([]),
  fetchBankTransactions: vi.fn().mockResolvedValue([]),
  syncBankAccount: vi.fn().mockResolvedValue({ synced: true }),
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

import { useBankAccounts, useBankTransactions, useSyncBankAccount } from '@/hooks/useBankAccounts';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBankAccounts', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useBankAccounts(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useBankAccounts(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});

describe('useBankTransactions', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useBankTransactions(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts accountId and limit', () => {
    const { result } = renderHook(() => useBankTransactions('acct-1', 20), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useSyncBankAccount', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useSyncBankAccount(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending is boolean', () => {
    const { result } = renderHook(() => useSyncBankAccount(), { wrapper });
    expect(typeof result.current.isPending).toBe('boolean');
  });
});
