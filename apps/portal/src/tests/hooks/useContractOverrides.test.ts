import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/contractOverrides', () => ({
  fetchTenantsForAdmin: vi.fn().mockResolvedValue([]),
  fetchContractOverrides: vi.fn().mockResolvedValue([]),
  createContractOverride: vi.fn().mockResolvedValue({ id: 'override-1' }),
}));

vi.mock('@/hooks/useToast', () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() }),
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

import {
  useTenantsList,
  useContractOverridesByTenant,
  useCreateContractOverride,
} from '@/hooks/useContractOverrides';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTenantsList', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useTenantsList(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useContractOverridesByTenant', () => {
  it('returns query object for given tenantId', () => {
    const { result } = renderHook(() => useContractOverridesByTenant('t1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is idle when tenantId is empty', () => {
    const { result } = renderHook(() => useContractOverridesByTenant(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateContractOverride', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useCreateContractOverride(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useCreateContractOverride(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});
