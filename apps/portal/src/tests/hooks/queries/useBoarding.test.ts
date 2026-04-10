import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/boarding', () => ({
  fetchDormitories: vi.fn().mockResolvedValue([]),
  fetchDormitoryById: vi.fn().mockResolvedValue({}),
  createDormitory: vi.fn().mockResolvedValue({}),
  updateDormitory: vi.fn().mockResolvedValue({}),
  deleteDormitory: vi.fn().mockResolvedValue(undefined),
  fetchRooms: vi.fn().mockResolvedValue([]),
  createRoom: vi.fn().mockResolvedValue({}),
  updateRoom: vi.fn().mockResolvedValue({}),
  deleteRoom: vi.fn().mockResolvedValue(undefined),
  fetchBedAllocations: vi.fn().mockResolvedValue([]),
  allocateBed: vi.fn().mockResolvedValue({}),
  endBedAllocation: vi.fn().mockResolvedValue({}),
  fetchExeatRequests: vi.fn().mockResolvedValue([]),
  createExeatRequest: vi.fn().mockResolvedValue({}),
  approveExeat: vi.fn().mockResolvedValue({}),
  rejectExeat: vi.fn().mockResolvedValue({}),
  returnFromExeat: vi.fn().mockResolvedValue({}),
  fetchMessBills: vi.fn().mockResolvedValue([]),
  createMessBill: vi.fn().mockResolvedValue({}),
  updateMessBill: vi.fn().mockResolvedValue({}),
  getBoardingStats: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useDormitories,
  useDormitory,
  useRooms,
  useBedAllocations,
  useBoardingStats,
  useExeatRequests,
  useCreateDormitory,
  useCreateRoom,
  useAllocateBed,
  useEndBedAllocation,
  useCreateExeatRequest,
  useApproveExeat,
  useRejectExeat,
  useReturnFromExeat,
} from '@/hooks/queries/useBoarding';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useBoarding hooks', () => {
  it('useDormitories returns result', () => {
    const { result } = renderHook(() => useDormitories(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDormitory returns result', () => {
    const { result } = renderHook(() => useDormitory('d1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useRooms returns result', () => {
    const { result } = renderHook(() => useRooms('d1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useBedAllocations returns result', () => {
    const { result } = renderHook(() => useBedAllocations(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useBoardingStats returns result', () => {
    const { result } = renderHook(() => useBoardingStats(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useExeatRequests returns result', () => {
    const { result } = renderHook(() => useExeatRequests(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateDormitory returns mutation', () => {
    const { result } = renderHook(() => useCreateDormitory(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateRoom returns mutation', () => {
    const { result } = renderHook(() => useCreateRoom(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAllocateBed returns mutation', () => {
    const { result } = renderHook(() => useAllocateBed(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useEndBedAllocation returns mutation', () => {
    const { result } = renderHook(() => useEndBedAllocation(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateExeatRequest returns mutation', () => {
    const { result } = renderHook(() => useCreateExeatRequest(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useApproveExeat returns mutation', () => {
    const { result } = renderHook(() => useApproveExeat(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useRejectExeat returns mutation', () => {
    const { result } = renderHook(() => useRejectExeat(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useReturnFromExeat returns mutation', () => {
    const { result } = renderHook(() => useReturnFromExeat(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
