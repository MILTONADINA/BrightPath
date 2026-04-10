import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/platform', () => ({
  fetchTenantsForDirectory: vi.fn().mockResolvedValue([]),
  fetchTenantRegistry: vi.fn().mockResolvedValue([]),
  suspendTenant: vi.fn().mockResolvedValue({ id: 't1', status: 'suspended' }),
  activateTenant: vi.fn().mockResolvedValue({ id: 't1', status: 'active' }),
  fetchTenantPrincipal: vi.fn().mockResolvedValue({ id: 'p1' }),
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

import {
  useTenantsForDirectory,
  useTenantRegistry,
  useSuspendTenant,
  useActivateTenant,
  useTenantPrincipal,
} from '@/hooks/useTenantDirectory';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTenantsForDirectory', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useTenantsForDirectory(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useTenantRegistry', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useTenantRegistry(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useSuspendTenant', () => {
  it('returns mutation object with mutate and isPending', () => {
    const { result } = renderHook(() => useSuspendTenant(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useSuspendTenant(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useActivateTenant', () => {
  it('returns mutation object with mutate and isPending', () => {
    const { result } = renderHook(() => useActivateTenant(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useActivateTenant(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useTenantPrincipal', () => {
  it('returns mutation object with mutate and isPending', () => {
    const { result } = renderHook(() => useTenantPrincipal(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
