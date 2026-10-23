import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// R71-02: mock the REAL post-interceptor shape — backendApi already unwraps the
// {success,data} envelope, so a GET resolves to the bare payload, not { data }.
// The old { data: { data: [] } } mock masked the houses hooks' data.data
// double-unwrap; with the real shape a hook that reads data.data fails the
// value assertions below.
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'a1' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 'a1' } }),
    delete: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

import { backendApi } from '@/lib/backend-api';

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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useActivities,
  useActivity,
  useCreateActivity,
  useUpdateActivity,
  useActivityParticipation,
  useEnrollInActivity,
  useActivitySessions,
  useHouses,
  useUpdateHouse,
  useAwardHousePoints,
  useDeductHousePoints,
  useHousePointsLeaderboard,
  useActivitiesStats,
} from '@/hooks/useExtraCurricular';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useExtraCurricular', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.get).mockResolvedValue({
      data: {
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      },
    });
  });

  it('useActivities returns query result', () => {
    const { result } = renderHook(() => useActivities(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useActivities accepts filters', () => {
    const { result } = renderHook(
      () => useActivities({ category: 'sports', status: 'active' }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });

  // R71-04: the backend returns raw extra_curricular_activities columns
  // (activity_name/activity_type/meeting_schedule/max_members); the hook must
  // reverse-map them to the Activity contract (name/category/schedule/
  // max_participants) or the table renders blank rows. Fails if the normalize
  // is removed.
  it('useActivities reverse-maps backend columns to the Activity contract', async () => {
    (backendApi.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: {
        data: [
          {
            id: 'act-1',
            activity_name: 'Chess Club',
            activity_type: 'academic',
            meeting_schedule: 'Mon 4pm',
            max_members: 20,
            status: 'active',
          },
        ],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });
    const { result } = renderHook(() => useActivities(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    const row = result.current.data?.[0];
    expect(row?.name).toBe('Chess Club');
    expect(row?.category).toBe('academic');
    expect(row?.schedule).toBe('Mon 4pm');
    expect(row?.max_participants).toBe(20);
  });

  it('useActivities exhausts bounded pages so activity 101 remains reachable', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `act-${index + 1}`,
      activity_name: `Activity ${index + 1}`,
      activity_type: 'club',
      status: 'active',
    }));
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({
        data: {
          data: firstPage,
          meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'session-100' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ ...firstPage[0], id: 'act-101', activity_name: 'Activity 101' }],
          meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
        },
      });

    const { result } = renderHook(() => useActivities(), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(101));
    // Rows are sorted by name for display, so assert reachability, not position.
    expect(result.current.data?.some((row) => row.id === 'act-101')).toBe(true);
    expect(backendApi.get).toHaveBeenNthCalledWith(2, '/activities', {
      params: { limit: 100, after: 'session-100' },
    });
  });

  it('useActivity reverse-maps the single-row backend columns', async () => {
    (backendApi.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: {
        id: 'act-9',
        activity_name: 'Drama',
        activity_type: 'arts',
        meeting_schedule: 'Fri 3pm',
        max_members: 15,
      },
    });
    const { result } = renderHook(() => useActivity('act-9'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.name).toBe('Drama');
    expect(result.current.data?.category).toBe('arts');
    expect(result.current.data?.schedule).toBe('Fri 3pm');
    expect(result.current.data?.max_participants).toBe(15);
  });

  it('useActivity is disabled without id', () => {
    const { result } = renderHook(() => useActivity(''), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useActivity fetches when id provided', () => {
    const { result } = renderHook(() => useActivity('act1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCreateActivity returns mutation', () => {
    const { result } = renderHook(() => useCreateActivity(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  // Return-value assertion: proves the mutation surfaces the unwrapped entity
  // from the real post-interceptor shape (`data` is the bare row), not
  // `data.data` (undefined under the double-unwrap bug).
  it('useCreateActivity returns the unwrapped activity row (not data.data)', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'act-9', activity_name: 'Chess Club' },
    });
    const { result } = renderHook(() => useCreateActivity(), { wrapper });
    const value = await result.current.mutateAsync({ name: 'Chess Club' });
    expect(value).toEqual({ id: 'act-9', activity_name: 'Chess Club' });
  });

  it('useUpdateActivity returns mutation', () => {
    const { result } = renderHook(() => useUpdateActivity(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });

  it('useActivityParticipation returns query result', () => {
    const { result } = renderHook(() => useActivityParticipation(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('useEnrollInActivity returns mutation', () => {
    const { result } = renderHook(() => useEnrollInActivity(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });

  it('useEnrollInActivity returns the unwrapped participation row (not data.data)', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'part-3', activity_id: 'act-1' },
    });
    const { result } = renderHook(() => useEnrollInActivity(), { wrapper });
    const value = await result.current.mutateAsync({ activityId: 'act-1', studentId: 's1' });
    expect(value).toEqual({ id: 'part-3', activity_id: 'act-1' });
  });

  it('useActivitySessions returns query result', () => {
    const { result } = renderHook(() => useActivitySessions(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('useActivitySessions exhausts bounded pages so session 101 remains reachable', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `session-${index + 1}`,
      session_date: '2026-09-01',
      status: 'scheduled',
    }));
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({
        data: {
          data: firstPage,
          meta: { total: 101, limit: 100, hasMore: true, nextCursor: 'session-100' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ ...firstPage[0], id: 'session-101' }],
          meta: { total: 101, limit: 100, hasMore: false, nextCursor: null },
        },
      });

    const { result } = renderHook(
      () => useActivitySessions({ upcoming: true }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toHaveLength(101));
    expect(result.current.data?.[100]?.id).toBe('session-101');
    expect(backendApi.get).toHaveBeenNthCalledWith(2, '/activities/sessions/list', {
      params: { upcoming: 'true', limit: 100, after: 'session-100' },
    });
  });

  it('useHouses returns query result', () => {
    const { result } = renderHook(() => useHouses(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  // R71-02: value assertion — proves the hook surfaces the unwrapped array, not
  // `data.data` (undefined). Fails if useHouses reverts to the double-unwrap.
  it('useHouses resolves the unwrapped array (not data.data)', async () => {
    (backendApi.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: [{ id: 'h1', name: 'Red House' }],
    });
    const { result } = renderHook(() => useHouses(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(Array.isArray(result.current.data)).toBe(true);
    expect(result.current.data?.[0]?.id).toBe('h1');
  });

  // PATCHes only the columns UpdateHouseDto whitelists. Raw House fields
  // (tenant_id, _count, head_student_id) must be dropped — they'd 400 under
  // forbidNonWhitelisted — and patron_staff_id must map to house_master_id.
  it('useUpdateHouse sends a whitelisted payload (patron_staff_id → house_master_id)', async () => {
    (backendApi.patch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'h1', name: 'Green' },
    });
    const { result } = renderHook(() => useUpdateHouse(), { wrapper });
    await result.current.mutateAsync({
      id: 'h1',
      name: 'Green',
      color: '#0f0',
      patron_staff_id: 'staff-7',
      tenant_id: 't1',
      head_student_id: 'stu-9',
      _count: { student_house_assignments: 3 },
    } as Parameters<typeof result.current.mutateAsync>[0]);
    expect(backendApi.patch).toHaveBeenCalledWith('/activities/houses/h1', {
      name: 'Green',
      color: '#0f0',
      house_master_id: 'staff-7',
    });
  });

  it('useUpdateHouse omits undefined keys for a partial edit', async () => {
    (backendApi.patch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'h1' },
    });
    const { result } = renderHook(() => useUpdateHouse(), { wrapper });
    await result.current.mutateAsync({ id: 'h1', motto: 'Onward' } as Parameters<
      typeof result.current.mutateAsync
    >[0]);
    expect(backendApi.patch).toHaveBeenCalledWith('/activities/houses/h1', {
      motto: 'Onward',
    });
  });

  it('useAwardHousePoints strips academicYearId (not whitelisted by AwardHousePointsDto)', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'hp1' },
    });
    const { result } = renderHook(() => useAwardHousePoints(), { wrapper });
    await result.current.mutateAsync({
      houseId: 'h1',
      studentId: 'st1',
      points: 10,
      reason: 'Excellence',
      academicYearId: 'ay1',
    });
    expect(backendApi.post).toHaveBeenCalledWith('/activities/houses/h1/points', {
      studentId: 'st1',
      points: 10,
      reason: 'Excellence',
    });
  });

  it('useDeductHousePoints strips academicYearId (shares AwardHousePointsDto)', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'hp2' },
    });
    const { result } = renderHook(() => useDeductHousePoints(), { wrapper });
    await result.current.mutateAsync({
      houseId: 'h1',
      points: 5,
      reason: 'Late',
      academicYearId: 'ay1',
    });
    expect(backendApi.post).toHaveBeenCalledWith('/activities/houses/h1/deduct', {
      points: 5,
      reason: 'Late',
    });
  });

  it('useHousePointsLeaderboard returns query result', () => {
    const { result } = renderHook(() => useHousePointsLeaderboard(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('useActivitiesStats returns query result', () => {
    const { result } = renderHook(() => useActivitiesStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});
