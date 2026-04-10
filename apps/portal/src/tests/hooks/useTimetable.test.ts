import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/timetable', () => ({
  fetchTimetableEntries: vi.fn().mockResolvedValue([]),
  fetchClassTimetable: vi.fn().mockResolvedValue([]),
  fetchTeacherTimetable: vi.fn().mockResolvedValue([]),
  fetchStudentTimetable: vi.fn().mockResolvedValue([]),
  createTimetableEntry: vi.fn().mockResolvedValue({ id: 'te1' }),
  updateTimetableEntry: vi.fn().mockResolvedValue({ id: 'te1' }),
  deleteTimetableEntry: vi.fn().mockResolvedValue(undefined),
  bulkCreateTimetableEntries: vi.fn().mockResolvedValue([{ id: 'te1' }]),
  checkSlotConflicts: vi.fn().mockResolvedValue([]),
  fetchAvailableSlots: vi.fn().mockResolvedValue([]),
  getStudentClassSectionId: vi.fn().mockResolvedValue('cs1'),
  DAYS_OF_WEEK: ['monday', 'tuesday'],
  PERIOD_OPTIONS: [{ label: '1', value: 1 }],
  STANDARD_PERIODS: [],
  dayNumberToName: vi.fn().mockReturnValue('monday'),
  dayNameToNumber: vi.fn().mockReturnValue(1),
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

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  useTimetableSlots,
  useClassTimetable,
  useTeacherTimetable,
  useStudentTimetable,
  useCreateTimetableSlot,
  useUpdateTimetableSlot,
  useDeleteTimetableSlot,
  useBulkCreateTimetableSlots,
  useAvailableSlots,
} from '@/hooks/useTimetable';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTimetableSlots', () => {
  it('returns query result when profile is loaded', () => {
    const { result } = renderHook(() => useTimetableSlots(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional filters', () => {
    const { result } = renderHook(() => useTimetableSlots('c1', 't1', 'monday'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useClassTimetable', () => {
  it('returns query result for valid classId', () => {
    const { result } = renderHook(() => useClassTimetable('c1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when classId is empty', () => {
    const { result } = renderHook(() => useClassTimetable(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useTeacherTimetable', () => {
  it('returns query result for valid userId', () => {
    const { result } = renderHook(() => useTeacherTimetable('u1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when userId is empty', () => {
    const { result } = renderHook(() => useTeacherTimetable(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useStudentTimetable', () => {
  it('returns query result for valid studentId', () => {
    const { result } = renderHook(() => useStudentTimetable('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when studentId is empty', () => {
    const { result } = renderHook(() => useStudentTimetable(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateTimetableSlot', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateTimetableSlot(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateTimetableSlot', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateTimetableSlot(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteTimetableSlot', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteTimetableSlot(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useBulkCreateTimetableSlots', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useBulkCreateTimetableSlots(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useAvailableSlots', () => {
  it('returns query result when all params provided', () => {
    const { result } = renderHook(() => useAvailableSlots('c1', 't1', 'monday'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when classId is empty', () => {
    const { result } = renderHook(() => useAvailableSlots('', 't1', 'monday'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
