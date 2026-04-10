/**
 * Tests for useMeanScores hooks (hooks/queries/useMeanScores.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/grades', () => ({
  getClassMeanScores: vi.fn().mockResolvedValue({ mean: 72, classId: 'c1' }),
  getSubjectMeanScores: vi.fn().mockResolvedValue({ mean: 68, subjectId: 'sub1' }),
  getStudentRankings: vi.fn().mockResolvedValue([{ studentId: 's1', rank: 1 }]),
  getAssessmentStatistics: vi.fn().mockResolvedValue({ mean: 75, stdDev: 10 }),
  getStudentAcademicTrends: vi.fn().mockResolvedValue([{ term: 'T1', score: 80 }]),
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
  useClassMeanScores,
  useSubjectMeanScores,
  useStudentRankings,
  useGradeDistribution,
  useAcademicTrends,
} from '@/hooks/queries/useMeanScores';

import * as gradesApi from '@/lib/api/grades';

describe('useMeanScores hooks', () => {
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

  describe('useClassMeanScores', () => {
    it('fetches class mean scores', async () => {
      const { result } = renderHook(() => useClassMeanScores('c1', 't1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ mean: 72, classId: 'c1' });
      expect(gradesApi.getClassMeanScores).toHaveBeenCalledWith('c1', 't1');
    });

    it('is disabled when classId is empty', () => {
      const { result } = renderHook(() => useClassMeanScores(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useSubjectMeanScores', () => {
    it('fetches subject mean scores', async () => {
      const { result } = renderHook(() => useSubjectMeanScores('sub1', 'c1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(gradesApi.getSubjectMeanScores).toHaveBeenCalledWith('sub1', 'c1');
    });

    it('is disabled when subjectId is empty', () => {
      const { result } = renderHook(() => useSubjectMeanScores(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStudentRankings', () => {
    it('fetches student rankings', async () => {
      const { result } = renderHook(() => useStudentRankings('c1', 't1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ studentId: 's1', rank: 1 }]);
      expect(gradesApi.getStudentRankings).toHaveBeenCalledWith('c1', 't1');
    });

    it('is disabled when either param is empty', () => {
      const { result } = renderHook(() => useStudentRankings('', 't1'), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useGradeDistribution', () => {
    it('fetches grade distribution for an assessment', async () => {
      const { result } = renderHook(() => useGradeDistribution('a1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ mean: 75, stdDev: 10 });
      expect(gradesApi.getAssessmentStatistics).toHaveBeenCalledWith('a1');
    });

    it('is disabled when assessmentId is empty', () => {
      const { result } = renderHook(() => useGradeDistribution(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useAcademicTrends', () => {
    it('fetches academic trends for a student', async () => {
      const { result } = renderHook(() => useAcademicTrends('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ term: 'T1', score: 80 }]);
      expect(gradesApi.getStudentAcademicTrends).toHaveBeenCalledWith('s1', 4);
    });

    it('uses custom term count when provided', async () => {
      const { result } = renderHook(() => useAcademicTrends('s1', 6), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(gradesApi.getStudentAcademicTrends).toHaveBeenCalledWith('s1', 6);
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useAcademicTrends(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });
});
