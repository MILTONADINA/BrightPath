/**
 * Tests for useGrades hooks (hooks/queries/useGrades.ts)
 *
 * Tests all grade and assessment query + mutation hooks.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock grades API
vi.mock('@/lib/api/grades', () => ({
  enterGrade: vi.fn().mockResolvedValue({ id: 'g1', score: 85 }),
  bulkEnterGrades: vi.fn().mockResolvedValue([{ id: 'g1' }, { id: 'g2' }]),
  updateGrade: vi.fn().mockResolvedValue({ id: 'g1', score: 90 }),
  fetchStudentGrades: vi.fn().mockResolvedValue([{ id: 'g1', score: 85 }]),
  fetchClassGrades: vi.fn().mockResolvedValue([{ id: 'g1' }]),
  getGradeStatistics: vi.fn().mockResolvedValue({ mean: 75, median: 78, min: 40, max: 98 }),
  createAssessment: vi.fn().mockResolvedValue({ id: 'a1', name: 'Midterm' }),
  fetchAssessments: vi.fn().mockResolvedValue([{ id: 'a1', name: 'Midterm' }]),
  generateReportCard: vi.fn().mockResolvedValue({ studentId: 's1', grades: [] }),
  fetchAssessmentById: vi.fn().mockResolvedValue({ id: 'a1', name: 'Midterm' }),
  updateAssessment: vi.fn().mockResolvedValue({ id: 'a1', name: 'Updated' }),
  deleteAssessment: vi.fn().mockResolvedValue(undefined),
  updateAssessmentStatus: vi.fn().mockResolvedValue({ id: 'a1', status: 'published' }),
  fetchAssessmentGrades: vi.fn().mockResolvedValue([{ id: 'g1' }]),
  upsertGrade: vi.fn().mockResolvedValue({ id: 'g1', score: 88 }),
  bulkUpsertGrades: vi.fn().mockResolvedValue([{ id: 'g1' }]),
  verifyGrade: vi.fn().mockResolvedValue({ id: 'g1', verified: true }),
  deleteGrade: vi.fn().mockResolvedValue(undefined),
  getAssessmentStatistics: vi.fn().mockResolvedValue({ mean: 72, stdDev: 12 }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'user1',
      tenant_id: 'tenant1',
      school_id: 'school1',
    },
    user: { id: 'user1' },
  }),
}));

import {
  gradeKeys,
  assessmentKeys,
  useStudentGrades,
  useClassGrades,
  useGradeStatistics,
  useReportCard,
  useAssessmentGrades,
  useAssessments,
  useGrades,
  useAssessment,
  useAssessmentStats,
  useEnterGrade,
  useBulkEnterGrades,
  useUpdateGrade,
  useUpsertGrade,
  useBulkUpsertGrades,
  useVerifyGrade,
  useDeleteGrade,
  useCreateAssessment,
  useUpdateAssessment,
  useUpdateAssessmentStatus,
  useDeleteAssessment,
} from '@/hooks/queries/useGrades';

import * as gradesApi from '@/lib/api/grades';

describe('useGrades Hooks', () => {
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

  // ========== QUERY KEY FACTORIES ==========

  describe('gradeKeys', () => {
    it('should generate correct student grades key', () => {
      expect(gradeKeys.studentGrades('s1', 't1')).toEqual(['grades', 'student', 's1', 't1']);
    });

    it('should generate correct class grades key', () => {
      expect(gradeKeys.classGrades('c1', 'sub1', 'a1')).toEqual(['grades', 'class', 'c1', 'sub1', 'a1']);
    });

    it('should generate correct statistics key', () => {
      expect(gradeKeys.statistics('c1', 'sub1', 'a1')).toEqual(['grades', 'stats', 'c1', 'sub1', 'a1']);
    });

    it('should generate correct report card key', () => {
      expect(gradeKeys.reportCard('s1', 't1')).toEqual(['grades', 'report', 's1', 't1']);
    });

    it('should generate correct assessment grades key', () => {
      expect(gradeKeys.assessmentGrades('a1')).toEqual(['grades', 'assessment', 'a1']);
    });
  });

  describe('assessmentKeys', () => {
    it('should generate correct byTerm key with termId', () => {
      expect(assessmentKeys.byTerm('t1')).toEqual(['assessments', 't1']);
    });

    it('should generate correct byTerm key without termId', () => {
      expect(assessmentKeys.byTerm()).toEqual(['assessments']);
    });

    it('should generate correct detail key', () => {
      expect(assessmentKeys.detail('a1')).toEqual(['assessments', 'detail', 'a1']);
    });

    it('should generate correct stats key', () => {
      expect(assessmentKeys.stats('a1')).toEqual(['assessments', 'stats', 'a1']);
    });
  });

  // ========== GRADE QUERIES ==========

  describe('useStudentGrades', () => {
    it('should fetch student grades', async () => {
      const { result } = renderHook(() => useStudentGrades('s1', 't1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'g1', score: 85 }]);
      expect(gradesApi.fetchStudentGrades).toHaveBeenCalledWith('s1', 't1');
    });

    it('should not fetch when studentId is empty', () => {
      const { result } = renderHook(() => useStudentGrades('', 't1'), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('should not fetch when termId is empty', () => {
      const { result } = renderHook(() => useStudentGrades('s1', ''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useClassGrades', () => {
    it('should fetch class grades', async () => {
      const { result } = renderHook(() => useClassGrades('c1', 'sub1', 'a1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(gradesApi.fetchClassGrades).toHaveBeenCalledWith('c1', 'sub1', 'a1');
    });

    it('should not fetch when any param is empty', () => {
      const { result } = renderHook(() => useClassGrades('', 'sub1', 'a1'), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useGradeStatistics', () => {
    it('should fetch grade statistics', async () => {
      const { result } = renderHook(() => useGradeStatistics('c1', 'sub1', 'a1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ mean: 75, median: 78, min: 40, max: 98 });
    });

    it('should not fetch when any param is empty', () => {
      const { result } = renderHook(() => useGradeStatistics('c1', '', 'a1'), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useReportCard', () => {
    it('should fetch report card', async () => {
      const { result } = renderHook(() => useReportCard('s1', 't1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(gradesApi.generateReportCard).toHaveBeenCalledWith('s1', 't1');
    });

    it('should not fetch when params are empty', () => {
      const { result } = renderHook(() => useReportCard('', ''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useAssessmentGrades', () => {
    it('should fetch assessment grades', async () => {
      const { result } = renderHook(() => useAssessmentGrades('a1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(gradesApi.fetchAssessmentGrades).toHaveBeenCalledWith('a1', 'tenant1');
    });

    it('should not fetch when assessmentId is empty', () => {
      const { result } = renderHook(() => useAssessmentGrades(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  // ========== ASSESSMENT QUERIES ==========

  describe('useAssessments', () => {
    it('should fetch assessments', async () => {
      const { result } = renderHook(() => useAssessments(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'a1', name: 'Midterm' }]);
    });

    it('should fetch assessments with termId', async () => {
      const { result } = renderHook(() => useAssessments('t1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(gradesApi.fetchAssessments).toHaveBeenCalledWith('t1');
    });
  });

  describe('useGrades (alias)', () => {
    it('should be the same as useAssessments', () => {
      expect(useGrades).toBe(useAssessments);
    });
  });

  describe('useAssessment', () => {
    it('should fetch assessment by id', async () => {
      const { result } = renderHook(() => useAssessment('a1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(gradesApi.fetchAssessmentById).toHaveBeenCalledWith('a1', 'tenant1');
    });

    it('should not fetch when id is empty', () => {
      const { result } = renderHook(() => useAssessment(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useAssessmentStats', () => {
    it('should fetch assessment statistics', async () => {
      const { result } = renderHook(() => useAssessmentStats('a1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(gradesApi.getAssessmentStatistics).toHaveBeenCalledWith('a1', 'tenant1');
    });

    it('should not fetch when assessmentId is empty', () => {
      const { result } = renderHook(() => useAssessmentStats(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  // ========== GRADE MUTATIONS ==========

  describe('useEnterGrade', () => {
    it('should enter a grade', async () => {
      const { result } = renderHook(() => useEnterGrade(), { wrapper });

      const input = {
        student_id: 's1',
        assessment_id: 'a1',
        class_id: 'c1',
        subject_id: 'sub1',
        term_id: 't1',
        marks_obtained: 85,
        max_marks: 100,
      };

      await act(async () => {
        result.current.mutate(input);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.enterGrade).toHaveBeenCalledWith(input, 'user1');
    });
  });

  describe('useBulkEnterGrades', () => {
    it('should bulk enter grades', async () => {
      const { result } = renderHook(() => useBulkEnterGrades(), { wrapper });

      const grades = [
        { student_id: 's1', assessment_id: 'a1', class_id: 'c1', subject_id: 'sub1', term_id: 't1', marks_obtained: 85, max_marks: 100 },
        { student_id: 's2', assessment_id: 'a1', class_id: 'c1', subject_id: 'sub1', term_id: 't1', marks_obtained: 72, max_marks: 100 },
      ];

      await act(async () => {
        result.current.mutate(grades);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.bulkEnterGrades).toHaveBeenCalledWith(grades, 'user1');
    });
  });

  describe('useUpdateGrade', () => {
    it('should update a grade', async () => {
      const { result } = renderHook(() => useUpdateGrade(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'g1', data: { marks_obtained: 90 } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.updateGrade).toHaveBeenCalledWith('g1', { marks_obtained: 90 });
    });
  });

  describe('useUpsertGrade', () => {
    it('should upsert a grade', async () => {
      const { result } = renderHook(() => useUpsertGrade(), { wrapper });

      const input = {
        student_id: 's1',
        assessment_id: 'a1',
        class_id: 'c1',
        subject_id: 'sub1',
        term_id: 't1',
        marks_obtained: 88,
        max_marks: 100,
      };

      await act(async () => {
        result.current.mutate(input);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.upsertGrade).toHaveBeenCalledWith(
        { ...input, tenant_id: 'tenant1' },
        'user1'
      );
    });
  });

  describe('useBulkUpsertGrades', () => {
    it('should bulk upsert grades', async () => {
      const { result } = renderHook(() => useBulkUpsertGrades(), { wrapper });

      const grades = [
        { student_id: 's1', assessment_id: 'a1', class_id: 'c1', subject_id: 'sub1', term_id: 't1', marks_obtained: 85, max_marks: 100 },
      ];

      await act(async () => {
        result.current.mutate(grades);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.bulkUpsertGrades).toHaveBeenCalledWith(
        grades.map(g => ({ ...g, tenant_id: 'tenant1' })),
        'user1'
      );
    });
  });

  describe('useVerifyGrade', () => {
    it('should verify a grade', async () => {
      const { result } = renderHook(() => useVerifyGrade(), { wrapper });

      await act(async () => {
        result.current.mutate('g1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.verifyGrade).toHaveBeenCalledWith('g1', 'tenant1', 'user1');
    });
  });

  describe('useDeleteGrade', () => {
    it('should delete a grade', async () => {
      const { result } = renderHook(() => useDeleteGrade(), { wrapper });

      await act(async () => {
        result.current.mutate('g1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.deleteGrade).toHaveBeenCalledWith('g1', 'tenant1');
    });
  });

  // ========== ASSESSMENT MUTATIONS ==========

  describe('useCreateAssessment', () => {
    it('should create an assessment', async () => {
      const { result } = renderHook(() => useCreateAssessment(), { wrapper });

      const input = {
        name: 'Final Exam',
        type: 'exam' as const,
        term_id: 't1',
        class_id: 'c1',
        subject_id: 'sub1',
        max_marks: 100,
        weight: 40,
        date: '2026-06-15',
        status: 'draft' as const,
      };

      await act(async () => {
        result.current.mutate(input);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.createAssessment).toHaveBeenCalledWith(input);
    });
  });

  describe('useUpdateAssessment', () => {
    it('should update an assessment', async () => {
      const { result } = renderHook(() => useUpdateAssessment(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'a1', data: { name: 'Updated Exam' } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.updateAssessment).toHaveBeenCalledWith('a1', { name: 'Updated Exam' });
    });
  });

  describe('useUpdateAssessmentStatus', () => {
    it('should update assessment status', async () => {
      const { result } = renderHook(() => useUpdateAssessmentStatus(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'a1', status: 'published' });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.updateAssessmentStatus).toHaveBeenCalledWith('a1', 'published');
    });
  });

  describe('useDeleteAssessment', () => {
    it('should delete an assessment', async () => {
      const { result } = renderHook(() => useDeleteAssessment(), { wrapper });

      await act(async () => {
        result.current.mutate('a1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(gradesApi.deleteAssessment).toHaveBeenCalledWith('a1');
    });
  });
});
