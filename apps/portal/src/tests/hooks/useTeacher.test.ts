/**
 * Tests for useTeacher hooks
 *
 * Tests each exported hook by mocking the teacher API functions and
 * rendering hooks with @testing-library/react + React Query wrapper.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock all dependencies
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
  useStaffRecord,
  useTeacherClasses,
  useTeacherClassSubjects,
  useTeacherTodayTimetable,
  useTeacherStats,
  useLMSStats,
  useTeacherAssignments,
  useClassEnrollments,
  useClassGrades,
  useCurrentTerm,
  useTeacherMaterials,
  useRecentAssignments,
  useRecentSubmissions,
  useTeacherStudents,
  useTeacherMessages,
  useHomeworkAssignments,
  useTeacherClassesFromTimetable,
  useStudentCountForClasses,
  useTeacherClassesWithDetails,
  useClassRoster,
  useTeacherSubjectsFromTimetable,
  useTeacherMaterialsWithCourses,
  useLMSDashboardStats,
  useLMSRecentAssignments,
  useLMSForumActivity,
  useTeacherClassSubjectCombos,
  useTeacherClassPerformance,
  useTeacherAssignmentStats,
  useTeacherClassesAndSubjects,
  useCurrentTermBySchool,
  useTeacherAssessmentsList,
  useTeacherCourses,
  useTerms,
  useTermAssessments,
  useGradeStatus,
  useClassStudentCount,
  useAssessmentDetail,
  useGradeRoster,
  useClassParents,
  useAllParents,
  useNotificationHistory,
  useCATs,
} from '@/hooks/useTeacher';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useTeacher Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useStaffRecord', () => {
    it('should fetch staff record when enabled', async () => {
      vi.mocked(teacherApi.fetchStaffRecord).mockResolvedValue({ id: 'staff1' } as any);
      const { result } = renderHook(() => useStaffRecord('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual({ id: 'staff1' });
    });

    it('should not fetch when userId missing', () => {
      const { result } = renderHook(() => useStaffRecord(undefined, 't1'), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useTeacherClasses', () => {
    it('should fetch classes when enabled', async () => {
      vi.mocked(teacherApi.fetchTeacherClasses).mockResolvedValue([{ id: 'tc1' }] as any);
      const { result } = renderHook(() => useTeacherClasses('staff1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual([{ id: 'tc1' }]);
    });
  });

  describe('useTeacherClassSubjects', () => {
    it('should fetch class subjects', async () => {
      vi.mocked(teacherApi.fetchTeacherClassSubjects).mockResolvedValue([{ id: 'cs1' }] as any);
      const { result } = renderHook(() => useTeacherClassSubjects('staff1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherTodayTimetable', () => {
    it('should fetch timetable when staffId provided', async () => {
      vi.mocked(teacherApi.fetchTeacherTodayTimetable).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherTodayTimetable('staff1', 'Monday'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherStats', () => {
    it('should fetch stats', async () => {
      vi.mocked(teacherApi.fetchTeacherStats).mockResolvedValue({ classCount: 5, studentCount: 150, pendingAssignments: 3, upcomingClasses: 2 });
      const { result } = renderHook(() => useTeacherStats('staff1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.classCount).toBe(5);
    });
  });

  describe('useLMSStats', () => {
    it('should fetch LMS stats', async () => {
      vi.mocked(teacherApi.fetchLMSStats).mockResolvedValue({ assignments: 10, pendingSubmissions: 5, forumPosts: 20, materials: 15 });
      const { result } = renderHook(() => useLMSStats('staff1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherAssignments', () => {
    it('should fetch assignments', async () => {
      vi.mocked(teacherApi.fetchTeacherAssignments).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherAssignments('staff1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useClassEnrollments', () => {
    it('should fetch enrollments', async () => {
      vi.mocked(teacherApi.fetchClassEnrollments).mockResolvedValue([]);
      const { result } = renderHook(() => useClassEnrollments('c1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('should not fetch without classId', () => {
      const { result } = renderHook(() => useClassEnrollments(undefined), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useClassGrades', () => {
    it('should fetch grades', async () => {
      vi.mocked(teacherApi.fetchClassGrades).mockResolvedValue([]);
      const { result } = renderHook(() => useClassGrades('c1', 's1', 'tm1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useCurrentTerm', () => {
    it('should fetch current term', async () => {
      vi.mocked(teacherApi.fetchCurrentTerm).mockResolvedValue({ id: 't1', name: 'Term 1', start_date: '', end_date: '' });
      const { result } = renderHook(() => useCurrentTerm('t1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherMaterials', () => {
    it('should fetch materials', async () => {
      vi.mocked(teacherApi.fetchTeacherMaterials).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherMaterials('staff1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useRecentAssignments', () => {
    it('should fetch recent assignments with default limit', async () => {
      vi.mocked(teacherApi.fetchRecentAssignments).mockResolvedValue([]);
      const { result } = renderHook(() => useRecentAssignments('staff1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useRecentSubmissions', () => {
    it('should fetch recent submissions', async () => {
      vi.mocked(teacherApi.fetchRecentSubmissions).mockResolvedValue([]);
      const { result } = renderHook(() => useRecentSubmissions('staff1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherStudents', () => {
    it('should fetch students', async () => {
      vi.mocked(teacherApi.fetchTeacherStudents).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherStudents('staff1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherMessages', () => {
    it('should fetch messages', async () => {
      vi.mocked(teacherApi.fetchTeacherMessages).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherMessages('staff1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useHomeworkAssignments', () => {
    it('should fetch homework', async () => {
      vi.mocked(teacherApi.fetchHomeworkAssignments).mockResolvedValue([]);
      const { result } = renderHook(() => useHomeworkAssignments('t1', 'c1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherClassesFromTimetable', () => {
    it('should fetch timetable classes', async () => {
      vi.mocked(teacherApi.fetchTeacherClassesFromTimetable).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherClassesFromTimetable('staff1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useStudentCountForClasses', () => {
    it('should fetch student counts', async () => {
      vi.mocked(teacherApi.fetchStudentCountForClasses).mockResolvedValue({ c1: 30 });
      const { result } = renderHook(() => useStudentCountForClasses(['c1']), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('should not fetch with empty array', () => {
      const { result } = renderHook(() => useStudentCountForClasses([]), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useTeacherClassesWithDetails', () => {
    it('should fetch classes with details', async () => {
      vi.mocked(teacherApi.fetchTeacherClassesWithDetails).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherClassesWithDetails('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useClassRoster', () => {
    it('should fetch roster', async () => {
      vi.mocked(teacherApi.fetchClassRoster).mockResolvedValue([]);
      const { result } = renderHook(() => useClassRoster('c1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('should respect enabled parameter', () => {
      const { result } = renderHook(() => useClassRoster('c1', 't1', false), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useTeacherSubjectsFromTimetable', () => {
    it('should fetch subjects', async () => {
      vi.mocked(teacherApi.fetchTeacherSubjectsFromTimetable).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherSubjectsFromTimetable('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherMaterialsWithCourses', () => {
    it('should fetch materials with courses', async () => {
      vi.mocked(teacherApi.fetchTeacherMaterialsWithCourses).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherMaterialsWithCourses('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useLMSDashboardStats', () => {
    it('should fetch LMS dashboard stats', async () => {
      vi.mocked(teacherApi.fetchLMSDashboardStats).mockResolvedValue({ assignments: 0, pending_submissions: 0, forum_posts: 0, materials: 0 });
      const { result } = renderHook(() => useLMSDashboardStats('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useLMSRecentAssignments', () => {
    it('should fetch recent LMS assignments', async () => {
      vi.mocked(teacherApi.fetchLMSRecentAssignments).mockResolvedValue([]);
      const { result } = renderHook(() => useLMSRecentAssignments('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useLMSForumActivity', () => {
    it('should fetch forum activity', async () => {
      vi.mocked(teacherApi.fetchLMSForumActivity).mockResolvedValue([]);
      const { result } = renderHook(() => useLMSForumActivity('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherClassSubjectCombos', () => {
    it('should fetch combos', async () => {
      vi.mocked(teacherApi.fetchTeacherClassSubjectCombos).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherClassSubjectCombos('u1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherAssignmentStats', () => {
    it('should fetch assignment stats', async () => {
      vi.mocked(teacherApi.fetchTeacherAssignmentStats).mockResolvedValue({ total: 10, graded: 8, pending: 2 });
      const { result } = renderHook(() => useTeacherAssignmentStats('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherClassesAndSubjects', () => {
    it('should fetch classes and subjects', async () => {
      vi.mocked(teacherApi.fetchTeacherClassesAndSubjects).mockResolvedValue({ classes: [], subjects: [] });
      const { result } = renderHook(() => useTeacherClassesAndSubjects('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useCurrentTermBySchool', () => {
    it('should fetch term by school', async () => {
      vi.mocked(teacherApi.fetchCurrentTermBySchool).mockResolvedValue(null);
      const { result } = renderHook(() => useCurrentTermBySchool('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherAssessmentsList', () => {
    it('should fetch assessments list', async () => {
      vi.mocked(teacherApi.fetchTeacherAssessmentsList).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherAssessmentsList('u1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTeacherCourses', () => {
    it('should fetch courses', async () => {
      vi.mocked(teacherApi.fetchTeacherCourses).mockResolvedValue([]);
      const { result } = renderHook(() => useTeacherCourses('t1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTerms', () => {
    it('should fetch terms', async () => {
      vi.mocked(teacherApi.fetchTerms).mockResolvedValue([]);
      const { result } = renderHook(() => useTerms('t1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useTermAssessments', () => {
    it('should fetch term assessments', async () => {
      vi.mocked(teacherApi.fetchTermAssessments).mockResolvedValue([]);
      const { result } = renderHook(() => useTermAssessments('t1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useGradeStatus', () => {
    it('should fetch grade status', async () => {
      vi.mocked(teacherApi.fetchGradeStatus).mockResolvedValue({ graded: 25, total: 30 });
      const { result } = renderHook(() => useGradeStatus('c1', 's1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useClassStudentCount', () => {
    it('should fetch student count', async () => {
      vi.mocked(teacherApi.fetchClassStudentCount).mockResolvedValue(35);
      const { result } = renderHook(() => useClassStudentCount('c1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBe(35);
    });
  });

  describe('useAssessmentDetail', () => {
    it('should fetch assessment detail', async () => {
      vi.mocked(teacherApi.fetchAssessmentDetail).mockResolvedValue({ id: 'a1', title: 'Test', max_marks: 100, type: 'exam', class_id: 'c1', subject_id: 's1' });
      const { result } = renderHook(() => useAssessmentDetail('a1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useGradeRoster', () => {
    it('should fetch grade roster', async () => {
      vi.mocked(teacherApi.fetchGradeRoster).mockResolvedValue({ students: [] });
      const { result } = renderHook(() => useGradeRoster('a1', 'c1', 's1', 't1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useClassParents', () => {
    it('should fetch class parents', async () => {
      vi.mocked(teacherApi.fetchClassParents).mockResolvedValue([]);
      const { result } = renderHook(() => useClassParents('c1', 's1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useAllParents', () => {
    it('should fetch all parents', async () => {
      vi.mocked(teacherApi.fetchAllParents).mockResolvedValue([]);
      const { result } = renderHook(() => useAllParents('s1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useNotificationHistory', () => {
    it('should fetch notification history', async () => {
      vi.mocked(teacherApi.fetchNotificationHistory).mockResolvedValue([]);
      const { result } = renderHook(() => useNotificationHistory('sender1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useCATs', () => {
    it('should fetch CATs', async () => {
      vi.mocked(teacherApi.fetchCATs).mockResolvedValue([]);
      const { result } = renderHook(() => useCATs('t1', 'c1', 'tm1'), { wrapper: createWrapper() });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });
});
