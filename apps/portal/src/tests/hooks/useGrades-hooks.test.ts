/**
 * Tests for useGrades hooks — actual hook rendering tests
 *
 * Tests each hook by mocking the grades/assignments API functions
 * and rendering hooks with @testing-library/react + React Query wrapper.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
vi.mock('@/lib/api/grades', () => ({
  fetchStudentAcademicPerformance: vi.fn(),
  fetchStudentGPARecords: vi.fn(),
  fetchAssessmentDetailWithStats: vi.fn(),
  fetchAssessmentGradeStats: vi.fn(),
}));

vi.mock('@/lib/api/assignments', () => ({
  fetchStudentAssignmentsWithSubmissions: vi.fn(),
}));

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: vi.fn(),
  },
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

// Mock the re-exported queries/useGrades module
vi.mock('@/hooks/queries/useGrades', () => ({}));

import {
  fetchStudentAcademicPerformance,
  fetchStudentGPARecords,
  fetchAssessmentDetailWithStats,
  fetchAssessmentGradeStats,
} from '@/lib/api/grades';

import { fetchStudentAssignmentsWithSubmissions } from '@/lib/api/assignments';
import { backendApi } from '@/lib/api/backend-api-client';

import {
  useStudentAcademicPerformance,
  useStudentGPARecords,
  useAssessmentDetail,
  useAssessmentGradeStats,
  useTeacherAssessmentStats,
  useClassPerformanceOverview,
  useStudentAssignments,
} from '@/hooks/useGrades';

const mockedFetchPerf = fetchStudentAcademicPerformance as ReturnType<typeof vi.fn>;
const mockedFetchGPA = fetchStudentGPARecords as ReturnType<typeof vi.fn>;
const mockedFetchDetail = fetchAssessmentDetailWithStats as ReturnType<typeof vi.fn>;
const mockedFetchGradeStats = fetchAssessmentGradeStats as ReturnType<typeof vi.fn>;
const mockedFetchAssignments = fetchStudentAssignmentsWithSubmissions as ReturnType<typeof vi.fn>;
const mockedBackendGet = backendApi.get as ReturnType<typeof vi.fn>;

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useGrades hooks (actual hook tests)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useStudentAcademicPerformance', () => {
    it('fetches academic performance for student and term', async () => {
      const perfData = { gpa: 3.5, averageScore: 85, subjectCount: 6 };
      mockedFetchPerf.mockResolvedValueOnce(perfData);

      const { result } = renderHook(
        () => useStudentAcademicPerformance('st1', 'term1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(perfData);
      expect(mockedFetchPerf).toHaveBeenCalledWith('st1', 'term1', 'tenant1');
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(
        () => useStudentAcademicPerformance('', 'term1'),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('is disabled when termId is empty', () => {
      const { result } = renderHook(
        () => useStudentAcademicPerformance('st1', ''),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentGPARecords', () => {
    it('fetches GPA records for user', async () => {
      const gpaData = [{ term: 'Fall 2025', gpa: 3.8 }];
      mockedFetchGPA.mockResolvedValueOnce(gpaData);

      const { result } = renderHook(
        () => useStudentGPARecords('user1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(gpaData);
      expect(mockedFetchGPA).toHaveBeenCalledWith('user1');
    });

    it('is disabled when userId is undefined', () => {
      const { result } = renderHook(
        () => useStudentGPARecords(undefined),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useAssessmentDetail', () => {
    it('fetches assessment detail with stats', async () => {
      const detail = { id: 'a1', name: 'Midterm', maxMarks: 100 };
      mockedFetchDetail.mockResolvedValueOnce(detail);

      const { result } = renderHook(
        () => useAssessmentDetail('a1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(detail);
    });

    it('is disabled when assessmentId is undefined', () => {
      const { result } = renderHook(
        () => useAssessmentDetail(undefined),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useAssessmentGradeStats', () => {
    it('fetches assessment grade statistics', async () => {
      const stats = { average: 75, highest: 98, lowest: 45 };
      mockedFetchGradeStats.mockResolvedValueOnce(stats);

      const { result } = renderHook(
        () => useAssessmentGradeStats('a1', 50),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(stats);
      expect(mockedFetchGradeStats).toHaveBeenCalledWith('a1', 50);
    });

    it('uses default passingMarks of 0', async () => {
      mockedFetchGradeStats.mockResolvedValueOnce({ average: 80 });

      const { result } = renderHook(
        () => useAssessmentGradeStats('a1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockedFetchGradeStats).toHaveBeenCalledWith('a1', 0);
    });

    it('is disabled when assessmentId is undefined', () => {
      const { result } = renderHook(
        () => useAssessmentGradeStats(undefined),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useTeacherAssessmentStats', () => {
    it('fetches teacher assessment stats from backend', async () => {
      const stats = { ungradedSubmissions: 5, upcomingAssessments: 2, totalAssessments: 10, averageClassScore: 78 };
      mockedBackendGet.mockResolvedValueOnce({ data: stats });

      const { result } = renderHook(
        () => useTeacherAssessmentStats('teacher1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(stats);
    });

    it('is disabled when teacherId is empty', () => {
      const { result } = renderHook(
        () => useTeacherAssessmentStats(''),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useClassPerformanceOverview', () => {
    it('fetches class performance data', async () => {
      const perfData = [{ classId: 'c1', className: 'Form 1A', subjectName: 'Math', averageScore: 72, studentCount: 30, passRate: 85 }];
      mockedBackendGet.mockResolvedValueOnce({ data: perfData });

      const { result } = renderHook(
        () => useClassPerformanceOverview('teacher1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(perfData);
    });

    it('is disabled when teacherId is empty', () => {
      const { result } = renderHook(
        () => useClassPerformanceOverview(''),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentAssignments', () => {
    it('fetches student assignments with submissions', async () => {
      const assignments = [{ id: 'asgn1', title: 'Homework 1' }];
      mockedFetchAssignments.mockResolvedValueOnce(assignments);

      const { result } = renderHook(
        () => useStudentAssignments('st1'),
        { wrapper: createWrapper() }
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual(assignments);
      expect(mockedFetchAssignments).toHaveBeenCalledWith('st1');
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(
        () => useStudentAssignments(''),
        { wrapper: createWrapper() }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });
  });
});
