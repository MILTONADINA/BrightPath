import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/tenant', () => ({
  fetchCountryPresets: vi.fn().mockResolvedValue([
    { id: 'KE', name: 'Kenya', currency: 'KES' },
    { id: 'NG', name: 'Nigeria', currency: 'NGN' },
  ]),
  getTenantCountryPresetId: vi.fn().mockResolvedValue('KE'),
  fetchDetailedCountryPreset: vi.fn().mockResolvedValue(null),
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

import { useCountryPresets } from '@/hooks/useCountryPresets';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCountryPresets', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useCountryPresets(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useCountryPresets(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('has error property', () => {
    const { result } = renderHook(() => useCountryPresets(), { wrapper });
    expect(result.current).toHaveProperty('error');
  });

  it('has status property', () => {
    const { result } = renderHook(() => useCountryPresets(), { wrapper });
    expect(result.current).toHaveProperty('status');
  });

  it('fetchStatus is defined', () => {
    const { result } = renderHook(() => useCountryPresets(), { wrapper });
    expect(result.current.fetchStatus).toBeDefined();
  });
});
