/**
 * Tests for useScheduleCreator hooks
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/scheduling', () => ({
  fetchActiveTimetable: vi.fn().mockResolvedValue({ id: 'tt1', name: 'Active' }),
  fetchScheduleCreatorClasses: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Grade 1' }]),
  fetchScheduleCreatorSubjects: vi.fn().mockResolvedValue([{ id: 's1', name: 'Math' }]),
  fetchTimetableEntries: vi.fn().mockResolvedValue([{ id: 'e1' }]),
  createScheduleEntry: vi.fn().mockResolvedValue({ id: 'e2' }),
}));

vi.mock('@/lib/api/scheduling/schedule-options', () => ({
  fetchTimetableOptionTeachers: vi.fn().mockResolvedValue([{ id: 't1', name: 'Teacher A' }]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 'ten1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import {
  useActiveTimetable,
  useScheduleClasses,
  useScheduleSubjects,
  useScheduleTeachers,
  useScheduleEntries,
  useCreateScheduleEntry,
} from '@/hooks/useScheduleCreator';
import { createScheduleEntry } from '@/lib/api/scheduling';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useActiveTimetable', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useActiveTimetable(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is enabled when tenant_id is present', async () => {
    const { result } = renderHook(() => useActiveTimetable(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual({ id: 'tt1', name: 'Active' });
  });
});

describe('useScheduleClasses', () => {
  it('returns classes query', async () => {
    const { result } = renderHook(() => useScheduleClasses(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'c1', name: 'Grade 1' }]);
  });
});

describe('useScheduleSubjects', () => {
  it('returns subjects query', async () => {
    const { result } = renderHook(() => useScheduleSubjects(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 's1', name: 'Math' }]);
  });
});

describe('useScheduleTeachers', () => {
  it('returns teachers query', async () => {
    const { result } = renderHook(() => useScheduleTeachers(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 't1', name: 'Teacher A' }]);
  });
});

describe('useScheduleEntries', () => {
  it('is disabled when timetableId is not provided', () => {
    const { result } = renderHook(() => useScheduleEntries(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('fetches entries when timetableId is provided', async () => {
    const { result } = renderHook(() => useScheduleEntries('tt1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toEqual([{ id: 'e1' }]);
  });
});

describe('useCreateScheduleEntry', () => {
  beforeEach(() => {
    vi.mocked(createScheduleEntry).mockClear();
  });

  it('returns a mutation object', () => {
    const { result } = renderHook(() => useCreateScheduleEntry('tt1'), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('posts a fully-shaped CreateScheduleEntryInput with the timetable_id injected', async () => {
    const { result } = renderHook(() => useCreateScheduleEntry('tt1'), { wrapper });

    await result.current.mutateAsync({
      class_id: 'c1',
      subject_id: 's1',
      teacher_id: 't1',
      day_of_week: 'monday',
      period_number: 1,
      start_time: '08:00',
      end_time: '08:45',
      room: 'R1',
    });

    expect(createScheduleEntry).toHaveBeenCalledTimes(1);
    expect(createScheduleEntry).toHaveBeenCalledWith({
      timetable_id: 'tt1',
      class_id: 'c1',
      subject_id: 's1',
      teacher_id: 't1',
      day_of_week: 'monday',
      period_number: 1,
      start_time: '08:00',
      end_time: '08:45',
      room: 'R1',
    });
  });
});
