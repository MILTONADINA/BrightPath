import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/health', () => ({
  fetchClinicVisitsForTenant: vi.fn().mockResolvedValue([]),
  createClinicVisitWithTenant: vi.fn().mockResolvedValue({ id: 'cv-1' }),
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

import { useClinicVisits, useCreateClinicVisit } from '@/hooks/useClinicVisits';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useClinicVisits', () => {
  it('returns query object with expected shape', () => {
    const { result } = renderHook(() => useClinicVisits(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useClinicVisits(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('fetchStatus is not undefined', () => {
    const { result } = renderHook(() => useClinicVisits(), { wrapper });
    expect(result.current.fetchStatus).toBeDefined();
  });
});

describe('useCreateClinicVisit', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useCreateClinicVisit(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useCreateClinicVisit(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});
