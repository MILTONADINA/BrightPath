import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { backendApi } from '@/lib/backend-api';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock the REAL post-interceptor shape — backendApi already unwraps the
// {success,data} envelope, so requests resolve to the bare payload
// (`{ data: <entity|array> }`), not the pre-interceptor double-wrapped
// `{ data: { data: <entity> } }`. The old double-wrapped mock masked the
// mutation hooks' `data.data` / `response.data.data` double-unwrap.
const mockGet = vi.fn().mockResolvedValue({ data: [] });

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: vi.fn().mockResolvedValue({ data: { id: 'item-1' } }),
    put: vi.fn().mockResolvedValue({ data: { id: 'item-1' } }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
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
import { backendApi } from '@/lib/backend-api';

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

  it('useCreateDormitory renames gender → gender_restriction and drops gender', async () => {
    const { result } = renderHook(() => useCreateDormitory(), { wrapper });
    await result.current.mutateAsync({
      name: 'Eagle Hall',
      capacity: 100,
      gender: 'male',
      is_active: true,
    } as never);
    expect(backendApi.post).toHaveBeenCalledWith('/boarding/dormitories', {
      name: 'Eagle Hall',
      capacity: 100,
      gender_restriction: 'male',
      is_active: true,
    });
  });

  it('useUpdateDormitory renames gender → gender_restriction on patch', async () => {
    const { result } = renderHook(() => useUpdateDormitory(), { wrapper });
    await result.current.mutateAsync({ id: 'd1', data: { gender: 'female' } } as never);
    expect(backendApi.patch).toHaveBeenCalledWith('/boarding/dormitories/d1', {
      gender_restriction: 'female',
    });
  });

  it('useUpdateDormitory flattens the { id, data } envelope (no nested data key)', async () => {
    const { result } = renderHook(() => useUpdateDormitory(), { wrapper });
    await result.current.mutateAsync({
      id: 'd2',
      data: { name: 'Falcon Hall', capacity: 80, gender: 'male', is_active: true },
    } as never);
    expect(backendApi.patch).toHaveBeenCalledWith('/boarding/dormitories/d2', {
      name: 'Falcon Hall',
      capacity: 80,
      gender_restriction: 'male',
      is_active: true,
    });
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

  // Return-value assertions: prove the mutation surfaces the unwrapped entity
  // from the real post-interceptor shape (`response.data` / `data` is the bare
  // row), not `response.data.data` / `data.data` (undefined under the bug).
  it('useAllocateBed returns the unwrapped allocation row (not response.data.data)', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'alloc-9', bed_number: 'B2' },
    });
    const { result } = renderHook(() => useAllocateBed(), { wrapper });
    const value = await result.current.mutateAsync({
      studentId: 's1', roomId: 'r1', bedNumber: 'B2', startDate: '2026-06-16', reason: 'Dormitory placement',
    });
    expect(value).toEqual({ id: 'alloc-9', bed_number: 'B2' });
  });

  it('BP-BOARDING-PLACE-001: useAllocateBed posts the placement contract with one intent per attempt', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'alloc-10', bed_number: 'B3' },
    });
    const { result } = renderHook(() => useAllocateBed(), { wrapper });
    await result.current.mutateAsync({
      studentId: 's1', roomId: 'r1', bedNumber: 'B3', startDate: '2026-06-16', reason: 'Dormitory placement',
    });
    expect(backendApi.post).toHaveBeenCalledWith('/boarding/placements', {
      learner_id: 's1',
      room_id: 'r1',
      bed_number: 'B3',
      start_date: '2026-06-16',
      reason: 'Dormitory placement',
      intent_id: expect.any(String),
    });
  });

  it('useCreateExeatRequest returns the unwrapped exeat row (not data.data)', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'exeat-7', status: 'pending' },
    });
    const { result } = renderHook(() => useCreateExeatRequest(), { wrapper });
    const value = await result.current.mutateAsync({ student_id: 's1' });
    expect(value).toEqual({ id: 'exeat-7', status: 'pending' });
  });

  it('useCreateExeatRequest inverse-maps to the backend CreateExeatRequestDto wire shape', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'exeat-8', status: 'pending' },
    });
    const { result } = renderHook(() => useCreateExeatRequest(), { wrapper });
    await result.current.mutateAsync({
      student_id: 's1',
      departure_date: '2026-01-15',
      expected_return_date: '2026-01-17',
      reason: 'Medical',
      destination: 'Nairobi',
      guardian_contact: '+254700000000',
      // client-controlled fields that must be stripped before POST:
      status: 'approved',
      actual_return_date: '2026-01-18',
    });
    expect(backendApi.post).toHaveBeenCalledWith('/boarding/leave-requests', {
      student_id: 's1',
      leave_start: '2026-01-15',
      leave_end: '2026-01-17',
      reason: 'Medical',
      destination: 'Nairobi',
      guardian_contact: '+254700000000',
    });
    const sentBody = (backendApi.post as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[1];
    expect(sentBody).not.toHaveProperty('departure_date');
    expect(sentBody).not.toHaveProperty('expected_return_date');
    expect(sentBody).not.toHaveProperty('status');
    expect(sentBody).not.toHaveProperty('actual_return_date');
  });
});

// These tests feed the REAL backend row shape (verified Prisma columns) and
// assert the boundary mappers translate them into the field names the pages
// read. Previously the tests fed fabricated frontend-shaped data, which is why
// the read-drift bugs shipped green.
describe('useBoarding — read-side mappers (real backend shape)', () => {
  it('useDormitories maps is_active/gender_restriction/building_number → status/dormitory_type/location', async () => {
    mockGet.mockResolvedValueOnce({
      data: [
        {
          id: 'd1',
          name: 'Blue House',
          capacity: 50,
          gender_restriction: 'male',
          building_number: 'Block A',
          floor_count: 3,
          is_active: true,
        },
        {
          id: 'd2',
          name: 'Red House',
          capacity: 40,
          gender_restriction: 'female',
          building_number: 'Block B',
          floor_count: 2,
          is_active: false,
        },
      ],
    });
    const { result } = renderHook(() => useDormitories(), { wrapper });
    await waitFor(() => expect(result.current.data?.length).toBe(2));
    const [d1, d2] = result.current.data!;
    expect(d1.status).toBe('active');
    expect(d1.dormitory_type).toBe('male');
    expect(d1.location).toBe('Block A');
    expect(d1.floor_count).toBe(3);
    expect(d2.status).toBe('inactive');
    expect(d2.dormitory_type).toBe('female');
    expect(d2.location).toBe('Block B');
  });

  it('useDormitoryRooms maps backend floor_number → floor', async () => {
    mockGet.mockResolvedValueOnce({
      data: [
        { id: 'r1', dormitory_id: 'd1', room_number: '101', floor_number: 2, capacity: 4, room_type: 'standard' },
      ],
    });
    const { result } = renderHook(() => useDormitoryRooms('d1'), { wrapper });
    await waitFor(() => expect(result.current.data?.length).toBe(1));
    expect(result.current.data![0].floor).toBe(2);
  });

  it('useExeatRequests maps backend leave_start/leave_end → departure_date/expected_return_date', async () => {
    mockGet.mockResolvedValueOnce({
      data: [
        {
          id: 'e1',
          student_id: 's1',
          status: 'pending',
          reason: 'Medical',
          leave_start: '2026-06-10T09:00:00.000Z',
          leave_end: '2026-06-12T18:00:00.000Z',
          students: { first_name: 'Ada', last_name: 'Obi' },
        },
      ],
    });
    const { result } = renderHook(() => useExeatRequests(), { wrapper });
    await waitFor(() => expect(result.current.data?.length).toBe(1));
    const row = result.current.data![0];
    expect(row.departure_date).toBe('2026-06-10T09:00:00.000Z');
    expect(row.expected_return_date).toBe('2026-06-12T18:00:00.000Z');
    // The page renders new Date(departure_date) — confirm it is a valid date,
    // i.e. NOT new Date(undefined) which would crash format().
    expect(Number.isNaN(new Date(row.departure_date).getTime())).toBe(false);
  });
});

describe('FR-012 / BP-BOARDING-LEAVE-APPROVE-AC-001: decision intent per user attempt', () => {
  it('a retried reject reuses its intent_id, and a new attempt after success gets a fresh one', async () => {
    const post = vi.mocked(backendApi.post);
    post.mockClear();
    post
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue({ data: { id: 'ex1' } } as never);
    const { result } = renderHook(() => useRejectExeat(), { wrapper });

    await expect(
      result.current.mutateAsync({ id: 'ex1', reason: 'Late return' }),
    ).rejects.toThrow('network');
    await result.current.mutateAsync({ id: 'ex1', reason: 'Late return' });
    await result.current.mutateAsync({ id: 'ex1', reason: 'Late return' });

    const intents = post.mock.calls.map(
      (call) => (call[1] as { intent_id: string }).intent_id,
    );
    expect(intents).toHaveLength(3);
    expect(intents[1]).toBe(intents[0]);
    expect(intents[2]).not.toBe(intents[1]);
  });
});
