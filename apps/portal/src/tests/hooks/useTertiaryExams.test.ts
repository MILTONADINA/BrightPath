import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/tertiary-exams', () => ({
  fetchExamPeriods: vi.fn().mockResolvedValue([]),
  createExamPeriod: vi.fn().mockResolvedValue({ id: 'ep1' }),
  fetchExamRegistrations: vi.fn().mockResolvedValue([]),
  registerForExam: vi.fn().mockResolvedValue({ id: 'er1' }),
  fetchTertiaryExamTimetable: vi.fn().mockResolvedValue([]),
  createExamTimetableEntry: vi.fn().mockResolvedValue({ id: 'et1' }),
  fetchExamVenues: vi.fn().mockResolvedValue([]),
  createExamVenue: vi.fn().mockResolvedValue({ id: 'ev1' }),
  fetchExamInvigilators: vi.fn().mockResolvedValue([]),
  assignInvigilator: vi.fn().mockResolvedValue({ id: 'ei1' }),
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
  useExamPeriods,
  useCreateExamPeriod,
  useExamRegistrations,
  useRegisterForExam,
  useTertiaryExamTimetable,
  useCreateExamTimetableEntry,
  useExamVenues,
  useCreateExamVenue,
  useExamInvigilators,
  useAssignInvigilator,
} from '@/hooks/useTertiaryExams';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useExamPeriods', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useExamPeriods(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional semesterId', () => {
    const { result } = renderHook(() => useExamPeriods('sem1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useCreateExamPeriod', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateExamPeriod(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useExamRegistrations', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useExamRegistrations(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional filters', () => {
    const { result } = renderHook(() => useExamRegistrations('ep1', 'stu1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useRegisterForExam', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useRegisterForExam(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useTertiaryExamTimetable', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useTertiaryExamTimetable(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreateExamTimetableEntry', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateExamTimetableEntry(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useExamVenues', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useExamVenues(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreateExamVenue', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateExamVenue(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useExamInvigilators', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useExamInvigilators(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional timetableId', () => {
    const { result } = renderHook(() => useExamInvigilators('tt1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useAssignInvigilator', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useAssignInvigilator(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
