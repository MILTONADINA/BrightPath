import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/maintenance', () => ({
  fetchMaintenanceStats: vi.fn().mockResolvedValue({ total: 5, open: 2, completed: 3 }),
  fetchMaintenanceRequests: vi.fn().mockResolvedValue([]),
  fetchMaintenanceRequest: vi.fn().mockResolvedValue({ id: 'req1', title: 'Fix AC' }),
  createMaintenanceRequest: vi.fn().mockResolvedValue({ id: 'req1' }),
  updateMaintenanceRequestStatus: vi.fn().mockResolvedValue({ id: 'req1', status: 'completed' }),
  updateMaintenanceRequest: vi.fn().mockResolvedValue({ id: 'req1' }),
  fetchFacilities: vi.fn().mockResolvedValue([]),
  fetchFacility: vi.fn().mockResolvedValue({ id: 'fac1', name: 'Lab A' }),
  createFacility: vi.fn().mockResolvedValue({ id: 'fac1' }),
  updateFacility: vi.fn().mockResolvedValue({ id: 'fac1' }),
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

import {
  useMaintenanceStats,
  useMaintenanceRequests,
  useMaintenanceRequest,
  useCreateMaintenanceRequest,
  useUpdateMaintenanceRequestStatus,
  useUpdateMaintenanceRequest,
  useFacilities,
  useFacility,
  useCreateFacility,
  useUpdateFacility,
} from '@/hooks/useMaintenance';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMaintenanceStats', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useMaintenanceStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useMaintenanceRequests', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useMaintenanceRequests(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts limit parameter', () => {
    const { result } = renderHook(() => useMaintenanceRequests(10), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useMaintenanceRequest', () => {
  it('is enabled when requestId provided', () => {
    const { result } = renderHook(() => useMaintenanceRequest('req1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when no requestId', () => {
    const { result } = renderHook(() => useMaintenanceRequest(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateMaintenanceRequest', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useCreateMaintenanceRequest(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateMaintenanceRequestStatus', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateMaintenanceRequestStatus(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateMaintenanceRequest', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateMaintenanceRequest(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useFacilities', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useFacilities(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useFacility', () => {
  it('is enabled when facilityId provided', () => {
    const { result } = renderHook(() => useFacility('fac1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when no facilityId', () => {
    const { result } = renderHook(() => useFacility(), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateFacility', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateFacility(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateFacility', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateFacility(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
