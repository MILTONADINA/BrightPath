import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/exams', () => ({
  fetchCurrentTermForExams: vi.fn().mockResolvedValue({
    id: 'term1',
    name: 'Term 1 2026',
    start_date: '2026-01-10',
    end_date: '2026-04-10',
  }),
  fetchCoursesForExams: vi.fn().mockResolvedValue([
    { id: 'crs1', name: 'Mathematics', code: 'MATH101' },
    { id: 'crs2', name: 'Physics', code: 'PHY101' },
  ]),
  fetchExamTimetableSlots: vi.fn().mockResolvedValue([
    { id: 'slot1', courseId: 'crs1', date: '2026-04-15', startTime: '09:00', endTime: '11:00', venue: 'Hall A' },
  ]),
  saveExamSlot: vi.fn().mockResolvedValue({
    id: 'slot2',
    courseId: 'crs2',
    date: '2026-04-20',
    startTime: '14:00',
    endTime: '16:00',
    venue: 'Hall B',
  }),
  deleteExamSlot: vi.fn().mockResolvedValue({ success: true }),
  // exam reports exports (same module)
  fetchTermsForExamReports: vi.fn().mockResolvedValue([]),
  fetchClassSections: vi.fn().mockResolvedValue([]),
  fetchCoursesForReports: vi.fn().mockResolvedValue([]),
  fetchExamReportStats: vi.fn().mockResolvedValue({}),
  generatePdfReport: vi.fn().mockResolvedValue({ url: '' }),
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import {
  useCurrentTermForExams,
  useCoursesForExams,
  useExamTimetableSlots,
  useSaveExamSlot,
  useDeleteExamSlot,
} from '@/hooks/useExamTimetable';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useExamTimetable', () => {
  it('useCurrentTermForExams returns defined result', () => {
    const { result } = renderHook(() => useCurrentTermForExams(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCurrentTermForExams resolves term data', async () => {
    const { result } = renderHook(() => useCurrentTermForExams(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });

  it('useCoursesForExams resolves to array', async () => {
    const { result } = renderHook(() => useCoursesForExams(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useExamTimetableSlots is disabled without termId', () => {
    const { result } = renderHook(() => useExamTimetableSlots(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useExamTimetableSlots fetches when termId provided', async () => {
    const { result } = renderHook(() => useExamTimetableSlots('term1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useSaveExamSlot returns mutate function', () => {
    const { result } = renderHook(() => useSaveExamSlot('term1', false), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useSaveExamSlot executes create mutation', async () => {
    const { result } = renderHook(() => useSaveExamSlot('term1', false), { wrapper });
    await act(async () => {
      result.current.mutate({
        slot: {
          course_id: 'crs2',
          exam_date: '2026-04-20',
          start_time: '14:00',
          end_time: '16:00',
          venue: 'Hall B',
          invigilator_id: 'staff1',
          term_id: 'term1',
        },
      });
    });
    await waitFor(() => expect(result.current.isIdle).toBe(false));
  });

  it('useDeleteExamSlot returns mutate function', () => {
    const { result } = renderHook(() => useDeleteExamSlot(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useDeleteExamSlot executes deletion', async () => {
    const { result } = renderHook(() => useDeleteExamSlot(), { wrapper });
    await act(async () => {
      result.current.mutate('slot1');
    });
    await waitFor(() => expect(result.current.isIdle).toBe(false));
  });
});
