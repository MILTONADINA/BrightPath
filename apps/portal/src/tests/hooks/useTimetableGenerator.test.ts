import { describe, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/timetable-generator', () => ({
  generateTimetableLegacy: vi.fn().mockResolvedValue([]),
  generateDefaultSlots: vi.fn().mockReturnValue([]),
  validateTimetable: vi.fn().mockReturnValue({ valid: true, conflicts: [] }),
}));

vi.mock('@/lib/api/timetable', () => ({
  fetchTimetableEntries: vi.fn().mockResolvedValue([]),
  bulkCreateTimetableEntries: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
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
  useGenerateTimetable,
  useValidateTimetable,
} from '@/hooks/useTimetableGenerator';
import * as generator from '@/lib/timetable-generator';
import * as timetableApi from '@/lib/api/timetable';
import { requirePermission } from '@/lib/authorization/checkPermissions';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useGenerateTimetable', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useGenerateTimetable(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('isSuccess');
  });

  it('starts in idle state', () => {
    const { result } = renderHook(() => useGenerateTimetable(), { wrapper });
    expect(result.current.isPending).toBe(false);
    expect(result.current.isIdle).toBe(true);
  });

  it('rejects an empty assignment set before authorization or persistence', async () => {
    const { result } = renderHook(() => useGenerateTimetable(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync({
        timetableId: 'timetable-1',
        classAssignments: [],
      })).rejects.toThrow(/no schedulable class assignments/i);
    });

    expect(requirePermission).not.toHaveBeenCalled();
    expect(timetableApi.bulkCreateTimetableEntries).not.toHaveBeenCalled();
  });

  it('persists and returns a non-empty generated schedule', async () => {
    vi.mocked(generator.generateDefaultSlots).mockReturnValueOnce([
      { dayOfWeek: 1, startTime: '08:00', endTime: '08:40' },
    ] as never);
    vi.mocked(generator.generateTimetableLegacy).mockResolvedValueOnce([
      {
        dayOfWeek: 1,
        startTime: '08:00',
        endTime: '08:40',
        assignment: { classId: 'class-1', courseId: 'subject-1', teacherId: 'teacher-1' },
      },
    ] as never);
    vi.mocked(timetableApi.bulkCreateTimetableEntries).mockResolvedValueOnce([
      { id: 'entry-1' },
    ] as never);
    const { result } = renderHook(() => useGenerateTimetable(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        timetableId: 'timetable-1',
        classAssignments: [{ classId: 'class-1', subjectId: 'subject-1', teacherId: 'teacher-1' }],
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(timetableApi.bulkCreateTimetableEntries).toHaveBeenCalledTimes(1);
  });
});

describe('useValidateTimetable', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useValidateTimetable(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
    expect(result.current).toHaveProperty('isError');
    expect(result.current).toHaveProperty('isSuccess');
  });

  it('starts in idle state', () => {
    const { result } = renderHook(() => useValidateTimetable(), { wrapper });
    expect(result.current.isPending).toBe(false);
    expect(result.current.isIdle).toBe(true);
  });
});
