import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockDownloadBlob = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/exams', () => ({
  fetchTermsForExamReports: vi.fn().mockResolvedValue([
    { id: 'term1', name: 'Term 1 2026', start_date: '2026-01-10', end_date: '2026-04-10' },
  ]),
  fetchClassSections: vi.fn().mockResolvedValue([
    { id: 'cls1', name: 'Grade 10A' },
    { id: 'cls2', name: 'Grade 10B' },
  ]),
  fetchCoursesForReports: vi.fn().mockResolvedValue([
    { id: 'crs1', name: 'Mathematics' },
    { id: 'crs2', name: 'English' },
  ]),
  fetchExamReportStats: vi.fn().mockResolvedValue({
    averageScore: 72.5,
    passRate: 85,
    totalStudents: 30,
  }),
  generatePdfReport: vi.fn().mockResolvedValue({
    blob: new Blob(['pdf'], { type: 'application/pdf' }),
    filename: 'exam-report-Term-1.pdf',
  }),
  // exam timetable exports (same module)
  fetchCurrentTermForExams: vi.fn().mockResolvedValue({ id: 'term1', name: 'Term 1 2026' }),
  fetchCoursesForExams: vi.fn().mockResolvedValue([{ id: 'crs1', name: 'Mathematics' }]),
  fetchExamTimetableSlots: vi.fn().mockResolvedValue([{ id: 'slot1', date: '2026-04-15' }]),
  saveExamSlot: vi.fn().mockResolvedValue({ id: 'slot2', date: '2026-04-20' }),
  deleteExamSlot: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/lib/utils/download', () => ({
  downloadBlob: mockDownloadBlob,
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

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import {
  useTermsForExamReports,
  useClassSections,
  useCoursesForReports,
  useExamReportStats,
  useGeneratePdfReport,
} from '@/hooks/useExamReports';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useExamReports', () => {
  it('useTermsForExamReports returns defined result', () => {
    const { result } = renderHook(() => useTermsForExamReports(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useTermsForExamReports resolves to array', async () => {
    const { result } = renderHook(() => useTermsForExamReports(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useClassSections resolves to array', async () => {
    const { result } = renderHook(() => useClassSections(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useCoursesForReports resolves to array', async () => {
    const { result } = renderHook(() => useCoursesForReports(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Array.isArray(result.current.data)).toBe(true);
  });

  it('useExamReportStats is disabled without termId', () => {
    const { result } = renderHook(() => useExamReportStats(undefined, 'cls1'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useExamReportStats fetches when termId provided', async () => {
    const { result } = renderHook(() => useExamReportStats('term1', 'cls1', 'crs1'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toBeDefined();
  });

  it('useGeneratePdfReport returns mutate function', () => {
    const { result } = renderHook(() => useGeneratePdfReport(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useGeneratePdfReport downloads the generated PDF using the server filename', async () => {
    const { result } = renderHook(() => useGeneratePdfReport(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ termId: 'term1', classId: 'cls1' });
    });
    expect(mockDownloadBlob).toHaveBeenCalledWith(
      expect.any(Blob),
      'exam-report-Term-1.pdf',
    );
  });
});
