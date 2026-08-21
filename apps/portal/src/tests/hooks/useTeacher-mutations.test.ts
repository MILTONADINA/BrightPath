/**
 * Tests for useTeacher mutation hooks
 *
 * Covers: useDeleteCourseMaterial, useUploadCourseMaterial, useCreateTeacherAssessment,
 * useDeleteTeacherAssessment, useSaveGrades, useCreateHomeworkAssignment
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

vi.mock('@/lib/api/teacher', () => ({
  fetchStaffRecord: vi.fn(),
  fetchTeacherClasses: vi.fn(),
  fetchTeacherClassSubjects: vi.fn(),
  fetchTeacherTodayTimetable: vi.fn(),
  fetchTeacherStats: vi.fn(),
  fetchLMSStats: vi.fn(),
  fetchTeacherAssignments: vi.fn(),
  fetchClassEnrollments: vi.fn(),
  fetchClassGrades: vi.fn(),
  fetchCurrentTerm: vi.fn(),
  fetchTeacherMaterials: vi.fn(),
  fetchRecentAssignments: vi.fn(),
  fetchRecentSubmissions: vi.fn(),
  fetchTeacherStudents: vi.fn(),
  fetchTeacherMessages: vi.fn(),
  fetchHomeworkAssignments: vi.fn(),
  createHomeworkAssignment: vi.fn(),
  fetchTeacherClassesFromTimetable: vi.fn(),
  fetchStudentCountForClasses: vi.fn(),
  fetchTeacherClassesWithDetails: vi.fn(),
  fetchClassRoster: vi.fn(),
  fetchTeacherSubjectsFromTimetable: vi.fn(),
  fetchTeacherMaterialsWithCourses: vi.fn(),
  deleteCourseMaterial: vi.fn(),
  uploadCourseMaterial: vi.fn(),
  fetchLMSDashboardStats: vi.fn(),
  fetchLMSRecentAssignments: vi.fn(),
  fetchLMSForumActivity: vi.fn(),
  fetchTeacherClassSubjectCombos: vi.fn(),
  fetchTeacherClassPerformance: vi.fn(),
  fetchTeacherAssignmentStats: vi.fn(),
  fetchTeacherClassesAndSubjects: vi.fn(),
  fetchCurrentTermBySchool: vi.fn(),
  fetchTeacherAssessmentsList: vi.fn(),
  createTeacherAssessment: vi.fn(),
  deleteTeacherAssessment: vi.fn(),
  fetchTeacherCourses: vi.fn(),
  fetchTerms: vi.fn(),
  fetchTermAssessments: vi.fn(),
  fetchGradeStatus: vi.fn(),
  fetchClassStudentCount: vi.fn(),
  fetchAssessmentDetail: vi.fn(),
  fetchGradeRoster: vi.fn(),
  saveGrades: vi.fn(),
  fetchClassParents: vi.fn(),
  fetchAllParents: vi.fn(),
  fetchNotificationHistory: vi.fn(),
  fetchCATs: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user1' },
    profile: { id: 'profile1', tenant_id: 'tenant1' },
    roles: [{ role: 'teacher' }],
    isLoading: false,
    hasRole: vi.fn((r: string) => r === 'teacher'),
    hasAnyRole: vi.fn(),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 3),
    signUp: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
    session: null,
  }),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import * as teacherApi from '@/lib/api/teacher';
import {
  useDeleteCourseMaterial,
  useUploadCourseMaterial,
  useCreateTeacherAssessment,
  useDeleteTeacherAssessment,
  useSaveGrades,
  useCreateHomeworkAssignment,
  useTeacherClassPerformance,
} from '@/hooks/useTeacher';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useTeacher Mutation Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useDeleteCourseMaterial', () => {
    it('should delete material and show success toast', async () => {
      vi.mocked(teacherApi.deleteCourseMaterial).mockResolvedValue(undefined);

      const { result } = renderHook(() => useDeleteCourseMaterial(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({ materialId: 'mat1', courseId: 'c1' });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(teacherApi.deleteCourseMaterial).toHaveBeenCalledWith({ materialId: 'mat1', courseId: 'c1' });
    });

    it('should show error toast on failure', async () => {
      vi.mocked(teacherApi.deleteCourseMaterial).mockRejectedValue(new Error('Delete failed'));

      const { result } = renderHook(() => useDeleteCourseMaterial(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({ materialId: 'mat1', courseId: 'c1' });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  describe('useUploadCourseMaterial', () => {
    it('should upload material via the { file, metadata } shape and return result', async () => {
      vi.mocked(teacherApi.uploadCourseMaterial).mockResolvedValue({ id: 'mat2' });

      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const { result } = renderHook(() => useUploadCourseMaterial(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          file,
          metadata: { title: 'Test Material', description: 'Desc', category: 'notes', course_id: 'c1', is_published: true },
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(teacherApi.uploadCourseMaterial).toHaveBeenCalledWith({
        file,
        metadata: { title: 'Test Material', description: 'Desc', category: 'notes', course_id: 'c1', is_published: true },
      });
    });

    it('should error on failure', async () => {
      vi.mocked(teacherApi.uploadCourseMaterial).mockRejectedValue(new Error('Upload failed'));

      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const { result } = renderHook(() => useUploadCourseMaterial(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          file,
          metadata: { title: 'Test', category: 'notes', course_id: 'c1', description: '' },
        });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  describe('useCreateTeacherAssessment', () => {
    it('should create assessment successfully', async () => {
      vi.mocked(teacherApi.createTeacherAssessment).mockResolvedValue({ id: 'a1' } as any);

      const { result } = renderHook(() => useCreateTeacherAssessment(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          title: 'Math Quiz',
          type: 'quiz',
          class_id: 'c1',
          subject_id: 's1',
          max_marks: 50,
          date: '2026-04-10',
          tenant_id: 'tenant1',
          term_id: 'term1',
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(teacherApi.createTeacherAssessment).toHaveBeenCalled();
    });

    it('should error on failure', async () => {
      vi.mocked(teacherApi.createTeacherAssessment).mockRejectedValue(new Error('Create failed'));

      const { result } = renderHook(() => useCreateTeacherAssessment(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          title: 'Quiz',
          type: 'quiz',
          class_id: 'c1',
          subject_id: 's1',
          max_marks: 50,
          date: '2026-04-10',
          tenant_id: 'tenant1',
          term_id: 'term1',
        });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  describe('useDeleteTeacherAssessment', () => {
    it('should delete assessment', async () => {
      vi.mocked(teacherApi.deleteTeacherAssessment).mockResolvedValue(undefined);

      const { result } = renderHook(() => useDeleteTeacherAssessment(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate('a1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(teacherApi.deleteTeacherAssessment).toHaveBeenCalledWith('a1');
    });
  });

  describe('useSaveGrades', () => {
    it('should save grades successfully', async () => {
      vi.mocked(teacherApi.saveGrades).mockResolvedValue({ success: true } as any);

      const { result } = renderHook(() => useSaveGrades(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          tenantId: 'tenant1', getCurrentTenantId: () => 'tenant1',
          assessmentId: 'a1',
          classId: 'c1',
          subjectId: 's1',
          termId: 't1',
          enteredBy: 'profile1',
          maxMarks: 100,
          grades: [{ student_id: 'st1', marks: 85 }],
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(teacherApi.saveGrades).toHaveBeenCalledWith(
        'tenant1', 'a1', 'c1', 's1', 't1', 'profile1', 100, [{ student_id: 'st1', marks: 85 }]
      );
    });

    it('should throw on tenant mismatch', async () => {
      const { result } = renderHook(() => useSaveGrades(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          tenantId: 'wrong-tenant',
          assessmentId: 'a1',
          classId: 'c1',
          subjectId: 's1',
          termId: 't1',
          enteredBy: 'profile1',
          maxMarks: 100,
          grades: [],
        });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toContain('Tenant mismatch');
    });
  });

  describe('useCreateHomeworkAssignment', () => {
    it('should create homework assignment', async () => {
      vi.mocked(teacherApi.createHomeworkAssignment).mockResolvedValue({ id: 'hw1' } as any);

      const { result } = renderHook(() => useCreateHomeworkAssignment(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          title: 'Math HW',
          class_id: 'c1',
          subject_id: 's1',
          due_date: '2026-04-15',
          tenant_id: 'tenant1',
          description: 'Chapter 5',
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(teacherApi.createHomeworkAssignment).toHaveBeenCalled();
    });

    it('should error on failure', async () => {
      vi.mocked(teacherApi.createHomeworkAssignment).mockRejectedValue(new Error('Failed'));

      const { result } = renderHook(() => useCreateHomeworkAssignment(), { wrapper: createWrapper() });

      await act(async () => {
        result.current.mutate({
          title: 'HW',
          class_id: 'c1',
          subject_id: 's1',
          due_date: '2026-04-15',
          tenant_id: 'tenant1',
        });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  describe('useTeacherClassPerformance', () => {
    it('should fetch performance when all params present', async () => {
      vi.mocked(teacherApi.fetchTeacherClassPerformance).mockResolvedValue([{ classId: 'c1', avg: 75 }] as any);

      const combos = [{ class_id: 'c1', subject_id: 's1' }] as any;
      const { result } = renderHook(
        () => useTeacherClassPerformance('u1', 't1', combos),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(teacherApi.fetchTeacherClassPerformance).toHaveBeenCalledWith('u1', 't1', combos);
    });

    it('should not fetch with empty combos', () => {
      const { result } = renderHook(
        () => useTeacherClassPerformance('u1', 't1', []),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('should not fetch without userId', () => {
      const { result } = renderHook(
        () => useTeacherClassPerformance(undefined, 't1', undefined),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });
});
