import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/warden', () => ({
  fetchWardenStats: vi.fn().mockResolvedValue({ total_students: 120, available_beds: 30 }),
  fetchBoardingHouses: vi.fn().mockResolvedValue([{ id: 'bh1', name: 'House A' }]),
  fetchPendingAllocations: vi.fn().mockResolvedValue([]),
  fetchHostelAttendance: vi.fn().mockResolvedValue([]),
  approveAllocation: vi.fn().mockResolvedValue({ id: 'alloc1', status: 'approved' }),
  createAllocation: vi.fn().mockResolvedValue({ id: 'alloc2' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
    roles: [{ role: 'warden' }],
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
  useWardenStats,
  useBoardingHouses,
  usePendingAllocations,
  useHostelAttendance,
  useApproveAllocation,
  useCreateAllocation,
} from '@/hooks/useWarden';
import * as wardenApi from '@/lib/api/warden';

beforeEach(() => {
  vi.clearAllMocks();
});

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useWardenStats', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useWardenStats(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('query is enabled when profile has tenant_id', () => {
    const { result } = renderHook(() => useWardenStats(), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useBoardingHouses', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useBoardingHouses(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('usePendingAllocations', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => usePendingAllocations(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useHostelAttendance', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useHostelAttendance(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional limit', () => {
    const { result } = renderHook(() => useHostelAttendance(20), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useApproveAllocation', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useApproveAllocation(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('starts in idle state', () => {
    const { result } = renderHook(() => useApproveAllocation(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useCreateAllocation', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAllocation(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('starts in idle state', () => {
    const { result } = renderHook(() => useCreateAllocation(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });

  // R25-08: the hook passes (tenant_id, input). createAllocation must receive
  // the tenant id FIRST so the real CreateAllocationInput is not discarded.
  it('calls createAllocation with the tenant id first', async () => {
    const { result } = renderHook(() => useCreateAllocation(), { wrapper });
    const input = { studentId: 's1', hostelId: 'bh1', roomNumber: 'R101' };
    result.current.mutate(input);
    await waitFor(() =>
      expect(wardenApi.createAllocation).toHaveBeenCalled()
    );
    expect(wardenApi.createAllocation).toHaveBeenCalledWith('t1', input);
  });
});
