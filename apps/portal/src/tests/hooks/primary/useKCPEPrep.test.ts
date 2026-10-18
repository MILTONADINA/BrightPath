import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({
  updateProgress: vi.fn().mockResolvedValue({}),
  fetchStudents: vi.fn().mockResolvedValue({ students: [], total: 0 }),
  fetchProgress: vi.fn().mockResolvedValue([]),
  getStats: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/api/institution', () => ({
  fetchKCPEPrepModules: vi.fn().mockResolvedValue([]),
  fetchKCPEStudentProgress: api.fetchProgress,
  updateKCPEStudentProgress: api.updateProgress,
  getKCPEStats: api.getStats,
}));
vi.mock('@/lib/api/students', () => ({ fetchStudents: api.fetchStudents }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useKCPEPrep } from '@/hooks/primary/useKCPEPrep';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useKCPEPrep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.updateProgress.mockResolvedValue({});
    api.fetchStudents.mockResolvedValue({ students: [], total: 0 });
    api.fetchProgress.mockResolvedValue([]);
    api.getStats.mockResolvedValue({});
  });

  it('returns result without args', () => {
    const { result } = renderHook(() => useKCPEPrep(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('exposes students, modules, stats, updateProgressMutation', () => {
    const { result } = renderHook(() => useKCPEPrep('t1', 'Mathematics', 's1'), { wrapper });
    expect(result.current).toHaveProperty('students');
    expect(result.current).toHaveProperty('modules');
    expect(result.current).toHaveProperty('studentProgress');
    expect(result.current).toHaveProperty('stats');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('updateProgressMutation');
  });

  it('is not loading when tenantId is missing', () => {
    const { result } = renderHook(() => useKCPEPrep(undefined), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });

  it('uses a bounded server-searchable active-student page', async () => {
    const { result } = renderHook(() => useKCPEPrep('t1'), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(api.fetchStudents).toHaveBeenCalledWith({
      status: 'active', search: undefined, limit: 100, offset: 0,
    });
  });

  it('keeps row 101 reachable through the next authoritative page', async () => {
    api.fetchStudents.mockResolvedValue({
      students: [{ id: 's101', first_name: 'Later', last_name: 'Student' }],
      total: 101,
    });
    const { result } = renderHook(
      () => useKCPEPrep('t1', 'all', '', 'Later', 2),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(api.fetchStudents).toHaveBeenCalledWith({
      status: 'active', search: 'Later', limit: 100, offset: 100,
    });
    expect(result.current.students?.[0]?.id).toBe('s101');
  });

  it('starts an untouched module in progress at zero rather than completing it', async () => {
    const { result } = renderHook(() => useKCPEPrep('t1', 'all', 's1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.updateProgressMutation.mutateAsync({
        moduleId: 'module-1',
        status: 'in_progress',
      });
    });

    expect(api.updateProgress).toHaveBeenCalledWith('t1', 's1', 'module-1', {
      is_complete: false,
      progress_percentage: 0,
    });
  });

  it('marks a newly selected student unavailable while their progress is loading', async () => {
    let resolveSecond!: (value: []) => void;
    const secondProgress = new Promise<[]>((resolve) => {
      resolveSecond = resolve;
    });
    api.fetchProgress.mockImplementation(async (_tenantId, studentId) =>
      studentId === 's2' ? secondProgress : [],
    );
    const { result, rerender } = renderHook(
      ({ studentId }) => useKCPEPrep('t1', 'all', studentId),
      { wrapper, initialProps: { studentId: 's1' } },
    );
    await waitFor(() => expect(result.current.isStudentProgressLoading).toBe(false));

    rerender({ studentId: 's2' });
    await waitFor(() => expect(result.current.isStudentProgressLoading).toBe(true));

    await act(async () => resolveSecond([]));
    await waitFor(() => expect(result.current.isStudentProgressLoading).toBe(false));
  });
});
