/**
 * Tests for useTVET hooks (hooks/queries/useTVET.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/tvet', () => ({
  fetchCompetencyUnits: vi.fn().mockResolvedValue([{ id: 'cu1', unit_code: 'CU001' }]),
  fetchStudentCompetencies: vi.fn().mockResolvedValue([{ id: 'sc1', student_id: 's1' }]),
  getCompetencyCompletionSummary: vi.fn().mockResolvedValue({ completed: 5, total: 10 }),
  fetchStudentAttachments: vi.fn().mockResolvedValue([{ id: 'att1', student_id: 's1' }]),
  fetchAttachmentLogbook: vi.fn().mockResolvedValue([{ id: 'log1' }]),
  createCompetencyUnit: vi.fn().mockResolvedValue({ id: 'cu1', unit_code: 'CU001' }),
  assessCompetency: vi.fn().mockResolvedValue({ id: 'ca1', status: 'competent' }),
  createIndustryAttachment: vi.fn().mockResolvedValue({ id: 'att1' }),
  approveIndustryAttachment: vi.fn().mockResolvedValue({ id: 'att1', status: 'approved' }),
  updateAttachmentStatus: vi.fn().mockResolvedValue({ id: 'att1', status: 'ongoing' }),
  gradeIndustryAttachment: vi.fn().mockResolvedValue({ id: 'att1', graded: true }),
  createLogbookEntry: vi.fn().mockResolvedValue({ id: 'log1' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useCompetencyUnits,
  useStudentCompetencies,
  useCompetencyCompletionSummary,
  useStudentAttachments,
  useAttachmentLogbook,
  useCreateCompetencyUnit,
  useAssessCompetency,
  useCreateIndustryAttachment,
  useApproveAttachment,
  useUpdateAttachmentStatus,
  useGradeAttachment,
  useCreateLogbookEntry,
} from '@/hooks/queries/useTVET';

import * as tvetApi from '@/lib/api/tvet';

describe('useTVET hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useCompetencyUnits', () => {
    it('fetches competency units for a program', async () => {
      const { result } = renderHook(() => useCompetencyUnits('prog1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'cu1', unit_code: 'CU001' }]);
      expect(tvetApi.fetchCompetencyUnits).toHaveBeenCalledWith('prog1');
    });

    it('is disabled when programId is empty', () => {
      const { result } = renderHook(() => useCompetencyUnits(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentCompetencies', () => {
    it('fetches student competencies', async () => {
      const { result } = renderHook(() => useStudentCompetencies('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(tvetApi.fetchStudentCompetencies).toHaveBeenCalledWith('s1', undefined);
    });

    it('fetches with enrollment id when provided', async () => {
      const { result } = renderHook(() => useStudentCompetencies('s1', 'enr1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(tvetApi.fetchStudentCompetencies).toHaveBeenCalledWith('s1', 'enr1');
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useStudentCompetencies(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useCompetencyCompletionSummary', () => {
    it('fetches competency completion summary', async () => {
      const { result } = renderHook(() => useCompetencyCompletionSummary('s1', 'prog1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ completed: 5, total: 10 });
      expect(tvetApi.getCompetencyCompletionSummary).toHaveBeenCalledWith('s1', 'prog1');
    });

    it('is disabled when either param is empty', () => {
      const { result } = renderHook(() => useCompetencyCompletionSummary('s1', ''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentAttachments', () => {
    it('fetches student industry attachments', async () => {
      const { result } = renderHook(() => useStudentAttachments('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(tvetApi.fetchStudentAttachments).toHaveBeenCalledWith('s1');
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useStudentAttachments(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useAttachmentLogbook', () => {
    it('fetches logbook for an attachment', async () => {
      const { result } = renderHook(() => useAttachmentLogbook('att1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(tvetApi.fetchAttachmentLogbook).toHaveBeenCalledWith('att1');
    });

    it('is disabled when attachmentId is empty', () => {
      const { result } = renderHook(() => useAttachmentLogbook(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useCreateCompetencyUnit', () => {
    it('creates a competency unit', async () => {
      const { result } = renderHook(() => useCreateCompetencyUnit(), { wrapper });
      await act(async () => {
        result.current.mutate({ unit_code: 'CU001' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(tvetApi.createCompetencyUnit).toHaveBeenCalled();
    });
  });

  describe('useAssessCompetency', () => {
    it('assesses a competency', async () => {
      const { result } = renderHook(() => useAssessCompetency(), { wrapper });
      await act(async () => {
        result.current.mutate({
          student_id: 's1',
          competency_unit_id: 'cu1',
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(tvetApi.assessCompetency).toHaveBeenCalled();
    });
  });

  describe('useCreateIndustryAttachment', () => {
    it('creates an industry attachment', async () => {
      const { result } = renderHook(() => useCreateIndustryAttachment(), { wrapper });
      await act(async () => {
        result.current.mutate({ student_id: 's1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(tvetApi.createIndustryAttachment).toHaveBeenCalled();
    });
  });

  describe('useApproveAttachment', () => {
    it('approves an attachment', async () => {
      const { result } = renderHook(() => useApproveAttachment(), { wrapper });
      await act(async () => {
        result.current.mutate('att1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(tvetApi.approveIndustryAttachment).toHaveBeenCalledWith('att1', 'u1');
    });
  });

  describe('useUpdateAttachmentStatus', () => {
    it('updates attachment status', async () => {
      const { result } = renderHook(() => useUpdateAttachmentStatus(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'att1', status: 'ongoing' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(tvetApi.updateAttachmentStatus).toHaveBeenCalledWith('att1', 'ongoing');
    });
  });

  describe('useGradeAttachment', () => {
    it('grades an attachment', async () => {
      const { result } = renderHook(() => useGradeAttachment(), { wrapper });
      await act(async () => {
        result.current.mutate({
          id: 'att1',
          scores: { industry_supervisor_score: 80, institution_assessor_score: 75 },
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(tvetApi.gradeIndustryAttachment).toHaveBeenCalledWith('att1', {
        industry_supervisor_score: 80,
        institution_assessor_score: 75,
      });
    });
  });

  describe('useCreateLogbookEntry', () => {
    it('creates a logbook entry', async () => {
      const { result } = renderHook(() => useCreateLogbookEntry(), { wrapper });
      await act(async () => {
        result.current.mutate({ attachment_id: 'att1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(tvetApi.createLogbookEntry).toHaveBeenCalled();
    });
  });
});
