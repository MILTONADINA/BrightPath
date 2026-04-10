import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: { data: [] } }),
    post: vi.fn().mockResolvedValue({ data: { data: { id: 'item-1' } } }),
    put: vi.fn().mockResolvedValue({ data: { data: { id: 'item-1' } } }),
    patch: vi.fn().mockResolvedValue({ data: { data: {} } }),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useDormitories,
  useDormitory,
  useCreateDormitory,
  useUpdateDormitory,
  useDormitoryRooms,
  useCreateRoom,
  useBedAllocations,
  useAllocateBed,
  useEndBedAllocation,
  useExeatRequests,
  useCreateExeatRequest,
  useApproveExeat,
  useRejectExeat,
  useRecordExeatReturn,
  useBoardingStats,
  useUniversityHostels,
  useMessBills,
} from '@/hooks/useBoarding';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBoarding — query hooks', () => {
  it('useDormitories returns query object', () => {
    const { result } = renderHook(() => useDormitories(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useDormitories accepts filters', () => {
    const { result } = renderHook(() => useDormitories({ type: 'boys', status: 'active' }), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDormitory returns query object', () => {
    const { result } = renderHook(() => useDormitory('dorm-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useDormitory is disabled when id is empty', () => {
    const { result } = renderHook(() => useDormitory(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useDormitoryRooms returns query object', () => {
    const { result } = renderHook(() => useDormitoryRooms('dorm-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useBedAllocations returns query object', () => {
    const { result } = renderHook(() => useBedAllocations(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useExeatRequests returns query object', () => {
    const { result } = renderHook(() => useExeatRequests(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useBoardingStats returns query object', () => {
    const { result } = renderHook(() => useBoardingStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useUniversityHostels returns query object', () => {
    const { result } = renderHook(() => useUniversityHostels(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useMessBills returns query object', () => {
    const { result } = renderHook(() => useMessBills(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useBoarding — mutation hooks', () => {
  it('useCreateDormitory returns mutation', () => {
    const { result } = renderHook(() => useCreateDormitory(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useUpdateDormitory returns mutation', () => {
    const { result } = renderHook(() => useUpdateDormitory(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useCreateRoom returns mutation', () => {
    const { result } = renderHook(() => useCreateRoom(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useAllocateBed returns mutation', () => {
    const { result } = renderHook(() => useAllocateBed(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useEndBedAllocation returns mutation', () => {
    const { result } = renderHook(() => useEndBedAllocation(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useCreateExeatRequest returns mutation', () => {
    const { result } = renderHook(() => useCreateExeatRequest(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useApproveExeat returns mutation', () => {
    const { result } = renderHook(() => useApproveExeat(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useRejectExeat returns mutation', () => {
    const { result } = renderHook(() => useRejectExeat(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useRecordExeatReturn returns mutation', () => {
    const { result } = renderHook(() => useRecordExeatReturn(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });
});
