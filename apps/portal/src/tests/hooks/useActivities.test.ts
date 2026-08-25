import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } },
    }),
    post: vi.fn().mockResolvedValue({ data: { id: 'a1', activity_name: 'Chess Club', activity_type: 'club', status: 'active', created_at: '', updated_at: '', tenant_id: 't1' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 'a1' } }),
    delete: vi.fn().mockResolvedValue({ data: {} }),
  },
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
  useActivities,
  useActivity,
  useCreateActivity,
  useUpdateActivity,
  useDeleteActivity,
  useActivitySessions,
  useHouses,
  useActivitiesStats,
  useActivityParticipation,
  useCompleteActivityParticipation,
  useEnrollStudent,
  useUnenrollStudent,
} from '@/hooks/useActivities';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useActivities', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useActivities(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional type filter', () => {
    const { result } = renderHook(() => useActivities({ category: 'sports' }), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('preserves the complete page envelope and sends server filters', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    const getMock = vi.mocked(backendApi.get);
    getMock.mockReset();
    getMock.mockResolvedValueOnce({
      data: {
        data: [{ id: 'activity-026', activity_name: 'Row 26 Activity' }],
        meta: { total: 26, page: 2, limit: 25, hasMore: false },
      },
    });

    const { result } = renderHook(
      () => useActivities({ page: 2, limit: 25, search: 'Row 26', category: 'club' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.data[0].id).toBe('activity-026');
    expect(result.current.data?.meta.total).toBe(26);
    expect(getMock).toHaveBeenCalledWith('/activities', {
      params: { page: 2, limit: 25, search: 'Row 26', category: 'club' },
    });
  });
});

describe('useActivity', () => {
  it('returns query result for a given id', () => {
    const { result } = renderHook(() => useActivity('a1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });
});

describe('useCreateActivity', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateActivity(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useUpdateActivity', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateActivity(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useDeleteActivity', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteActivity(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useActivitySessions', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useActivitySessions(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useHouses', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useHouses(), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useActivitiesStats', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useActivitiesStats(), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useActivityParticipation', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useActivityParticipation('a1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('reads the canonical /activities/participation/list route with activityId param', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    const getMock = vi.mocked(backendApi.get);
    getMock.mockReset();
    getMock.mockResolvedValueOnce({
      data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } },
    });

    const { result } = renderHook(() => useActivityParticipation('a1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(getMock).toHaveBeenCalledWith('/activities/participation/list', {
      params: { activityId: 'a1', page: 1, limit: 25 },
    });
    // Must NOT hit the non-existent /activities/:id/participants route (404).
    expect(getMock).not.toHaveBeenCalledWith(
      expect.stringContaining('/participants'),
    );
  });

  it('unwraps the inner {data} pagination envelope', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    const getMock = vi.mocked(backendApi.get);
    getMock.mockClear();
    getMock.mockResolvedValueOnce({
      data: {
        data: [{ id: 'p1', student_id: 's1' }],
        meta: { total: 101, page: 2, limit: 100, hasMore: false },
      },
    });

    const { result } = renderHook(
      () => useActivityParticipation('a1', { page: 2, limit: 100, search: 'Zulu', status: 'active' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({
      data: [{ id: 'p1', student_id: 's1' }],
      meta: { total: 101, page: 2, limit: 100, hasMore: false },
    });
    expect(getMock).toHaveBeenCalledWith('/activities/participation/list', {
      params: {
        activityId: 'a1',
        page: 2,
        limit: 100,
        search: 'Zulu',
        status: 'active',
      },
    });
  });

  it('exhausts bounded active-participant pages for enrollment eligibility', async () => {
    const { backendApi } = await import('@/lib/backend-api');
    const getMock = vi.mocked(backendApi.get);
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: `p${index + 1}`,
      student_id: `s${index + 1}`,
    }));
    getMock.mockReset();
    getMock
      .mockResolvedValueOnce({
        data: {
          data: firstPage,
          meta: { total: 101, page: 1, limit: 100, hasMore: true },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'p101', student_id: 's101' }],
          meta: { total: 101, page: 2, limit: 100, hasMore: false },
        },
      });

    const { result } = renderHook(() => useCompleteActivityParticipation('a1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(101);
    expect(result.current.data?.[100].student_id).toBe('s101');
    expect(getMock).toHaveBeenNthCalledWith(2, '/activities/participation/list', {
      params: { activityId: 'a1', page: 2, limit: 100, status: 'active' },
    });
  });
});

describe('useEnrollStudent', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useEnrollStudent(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useUnenrollStudent', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUnenrollStudent(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
  });
});
