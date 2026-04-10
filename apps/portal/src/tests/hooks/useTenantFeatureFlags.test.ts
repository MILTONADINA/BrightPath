import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/tenant', () => ({
  fetchTenantFeatureFlags: vi.fn().mockResolvedValue([]),
  toggleFeatureFlag: vi.fn().mockResolvedValue({ id: 'ff1', is_enabled: true }),
  createFeatureFlag: vi.fn().mockResolvedValue({ id: 'ff2' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import { useTenantFeatureFlags } from '@/hooks/useTenantFeatureFlags';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTenantFeatureFlags', () => {
  it('returns flags, isLoading, toggleFlag, and createFlag', () => {
    const { result } = renderHook(() => useTenantFeatureFlags(), { wrapper });
    expect(result.current).toHaveProperty('flags');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('toggleFlag');
    expect(result.current).toHaveProperty('createFlag');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useTenantFeatureFlags(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('toggleFlag is a function', () => {
    const { result } = renderHook(() => useTenantFeatureFlags(), { wrapper });
    expect(typeof result.current.toggleFlag).toBe('function');
  });

  it('createFlag is a function', () => {
    const { result } = renderHook(() => useTenantFeatureFlags(), { wrapper });
    expect(typeof result.current.createFlag).toBe('function');
  });

  it('accepts optional tenantId parameter', () => {
    const { result } = renderHook(() => useTenantFeatureFlags('t2'), { wrapper });
    expect(result.current).toHaveProperty('flags');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('works without tenantId', () => {
    const { result } = renderHook(() => useTenantFeatureFlags(undefined), { wrapper });
    expect(result.current).toHaveProperty('flags');
  });
});
