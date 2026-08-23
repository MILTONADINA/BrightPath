import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/sessions', () => ({
  fetchAPIKeys: vi.fn().mockResolvedValue([]),
  createAPIKey: vi.fn().mockResolvedValue({ key: { id: 'k1' }, plaintext: 'bp_test' }),
  revokeAPIKey: vi.fn().mockResolvedValue(undefined),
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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { useAPIKeys } from '@/hooks/useAPIKeys';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAPIKeys', () => {
  it('returns result', () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes apiKeys, isLoading, error, refetch, createAPIKey, revokeAPIKey', () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    expect(result.current).toHaveProperty('apiKeys');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
    expect(result.current).toHaveProperty('createAPIKey');
    expect(result.current).toHaveProperty('revokeAPIKey');
  });

  it('createAPIKey is a function', () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    expect(typeof result.current.createAPIKey).toBe('function');
  });

  it('revokeAPIKey is a function', () => {
    const { result } = renderHook(() => useAPIKeys(), { wrapper });
    expect(typeof result.current.revokeAPIKey).toBe('function');
  });
});
