/**
 * Extended tests for useAcademicData hooks
 *
 * Covers mutation hooks: useCreateAcademicYear, useUpdateAcademicYear, useDeleteAcademicYear,
 * useCreateTerm, useUpdateTerm, useDeleteTerm, useCreateProgram, useUpdateProgram, useDeleteProgram,
 * useCreateClassSection, useUpdateClassSection, useDeleteClassSection,
 * useCreateCourse, useUpdateCourse, useDeleteCourse
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

vi.mock('@/lib/api/enrollments', () => ({
  fetchSchoolIdByTenant: vi.fn().mockResolvedValue('school1'),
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

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1', school_id: 'school1' },
    user: { id: 'user1' },
  }),
}));

import {
  useAcademicYears,
  useCreateAcademicYear,
  useUpdateAcademicYear,
  useDeleteAcademicYear,
  useTerms,
  useCreateTerm,
  useUpdateTerm,
  useDeleteTerm,
  usePrograms,
  useCreateProgram,
  useUpdateProgram,
  useDeleteProgram,
  useClassSections,
  useCreateClassSection,
  useUpdateClassSection,
  useDeleteClassSection,
  useCourses,
  useCreateCourse,
  useUpdateCourse,
  useDeleteCourse,
} from '@/hooks/useAcademicData';

describe('useAcademicData Extended', () => {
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

  // ========== Academic Years ==========

  describe('useAcademicYears', () => {
    it('should fetch academic years', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'ay1', name: '2026' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } } });
      const { result } = renderHook(() => useAcademicYears(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual([{ id: 'ay1', name: '2026' }]);
    });

    it('should error (not return []) for a non-page response', async () => {
      mockGet.mockResolvedValue({ data: null });
      const { result } = renderHook(() => useAcademicYears(), { wrapper });
      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.data).toBeUndefined();
    });
  });

  describe('useCreateAcademicYear', () => {
    it('should create academic year', async () => {
      mockPost.mockResolvedValue({ data: { id: 'ay1', name: '2026' } });

      const { result } = renderHook(() => useCreateAcademicYear(), { wrapper });

      await act(async () => {
        result.current.mutate({
          name: '2026',
          start_date: '2026-01-01',
          end_date: '2026-12-31',
          is_current: true,
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockPost).toHaveBeenCalledWith('/academic/calendar-years', expect.objectContaining({ name: '2026', intent_id: expect.any(String) }));
    });

    it('reuses the submission intent when React Query retries', async () => {
      queryClient.setDefaultOptions({ mutations: { retry: 1, retryDelay: 0 } });
      mockPost.mockRejectedValueOnce(new Error('Network interrupted'))
        .mockResolvedValueOnce({ data: { id: 'ay1', name: '2026' } });
      const { result } = renderHook(() => useCreateAcademicYear(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ name: '2026', start_date: '2026-01-01', end_date: '2026-12-31', is_current: false });
      });

      expect(mockPost).toHaveBeenCalledTimes(2);
      expect(mockPost.mock.calls[0]).toEqual(mockPost.mock.calls[1]);
      expect(mockPost.mock.calls[1]).toEqual(['/academic/calendar-years', expect.objectContaining({ intent_id: expect.any(String) })]);
    });

    it('should handle post error gracefully', async () => {
      mockPost.mockRejectedValue(new Error('School ID lookup failed'));

      const { result } = renderHook(() => useCreateAcademicYear(), { wrapper });

      await act(async () => {
        result.current.mutate({
          name: '2027',
          start_date: '2027-01-01',
          end_date: '2027-12-31',
          is_current: false,
        });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });

    it('should handle error', async () => {
      mockPost.mockRejectedValue(new Error('Creation failed'));

      const { result } = renderHook(() => useCreateAcademicYear(), { wrapper });

      await act(async () => {
        result.current.mutate({ name: '2026', start_date: '2026-01-01', end_date: '2026-12-31', is_current: false });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  describe('useUpdateAcademicYear', () => {
    it('should update academic year', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'ay1', name: 'Updated' } });

      const { result } = renderHook(() => useUpdateAcademicYear(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'ay1', data: { name: 'Updated' } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockPatch).toHaveBeenCalledWith('/academic/years/ay1', { name: 'Updated' });
    });
  });

  describe('useDeleteAcademicYear', () => {
    it('should delete academic year', async () => {
      mockDelete.mockResolvedValue({ data: {} });

      const { result } = renderHook(() => useDeleteAcademicYear(), { wrapper });

      await act(async () => {
        result.current.mutate('ay1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockDelete).toHaveBeenCalledWith('/academic/years/ay1');
    });
  });

  // ========== Terms ==========

  describe('useTerms', () => {
    it('should fetch terms with academic year filter', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 't1', name: 'Term 1' }] });
      const { result } = renderHook(() => useTerms('ay1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockGet).toHaveBeenCalledWith('/academic/terms', { params: { academic_year_id: 'ay1' } });
    });

    it('should fetch terms without filter', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const { result } = renderHook(() => useTerms(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockGet).toHaveBeenCalledWith('/academic/terms', { params: {} });
    });
  });

  describe('useCreateTerm', () => {
    it('should create term', async () => {
      mockPost.mockResolvedValue({ data: { id: 't1' } });

      const { result } = renderHook(() => useCreateTerm(), { wrapper });

      await act(async () => {
        result.current.mutate({ name: 'Term 1', number: 1, academic_year_id: 'ay1', start_date: '2026-01-01', end_date: '2026-04-30', is_current: true });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUpdateTerm', () => {
    it('should update term', async () => {
      mockPatch.mockResolvedValue({ data: { id: 't1' } });

      const { result } = renderHook(() => useUpdateTerm(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 't1', data: { name: 'Updated Term' } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useDeleteTerm', () => {
    it('should delete term', async () => {
      mockDelete.mockResolvedValue({ data: {} });

      const { result } = renderHook(() => useDeleteTerm(), { wrapper });

      await act(async () => {
        result.current.mutate('t1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ========== Programs ==========

  describe('usePrograms', () => {
    it('should fetch programs', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'p1', program_name: 'Science' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const { result } = renderHook(() => usePrograms(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useCreateProgram', () => {
    it('should create program', async () => {
      mockPost.mockResolvedValue({ data: { id: 'p1' } });

      const { result } = renderHook(() => useCreateProgram(), { wrapper });

      await act(async () => {
        result.current.mutate({ name: 'Science', level: 'secondary', duration_years: 4 });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUpdateProgram', () => {
    it('should update program', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'p1' } });

      const { result } = renderHook(() => useUpdateProgram(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'p1', data: { name: 'Updated' } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useDeleteProgram', () => {
    it('should delete program', async () => {
      mockDelete.mockResolvedValue({ data: {} });

      const { result } = renderHook(() => useDeleteProgram(), { wrapper });

      await act(async () => {
        result.current.mutate('p1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ========== Class Sections ==========

  describe('useClassSections', () => {
    it('should fetch + unwrap the paginated envelope with program filter', async () => {
      // GET /classes returns a paginated { data, meta } envelope, not a plain array.
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'cs1', name: 'Form 1A' }],
          meta: { total: 1, page: 1, limit: 25, hasMore: false },
        },
      });
      const { result } = renderHook(() => useClassSections('p1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockGet).toHaveBeenCalledWith('/classes', {
        params: { program_id: 'p1', page: 1, limit: 100 },
      });
      expect(result.current.data).toEqual([{ id: 'cs1', name: 'Form 1A' }]);
    });

    it('should fetch class sections without filter', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } });
      const { result } = renderHook(() => useClassSections(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useCreateClassSection', () => {
    it('should create class section', async () => {
      mockPost.mockResolvedValue({ data: { id: 'cs1' } });

      const { result } = renderHook(() => useCreateClassSection(), { wrapper });

      await act(async () => {
        result.current.mutate({ school_id: 'school1', name: 'Form 1A', code: null, grade_level_id: null, program_id: 'p1', capacity: 40, academic_year_id: 'ay1' });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUpdateClassSection', () => {
    it('should update class section', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'cs1' } });

      const { result } = renderHook(() => useUpdateClassSection(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'cs1', data: { capacity: 45 } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useDeleteClassSection', () => {
    it('should delete class section', async () => {
      mockDelete.mockResolvedValue({ data: {} });

      const { result } = renderHook(() => useDeleteClassSection(), { wrapper });

      await act(async () => {
        result.current.mutate('cs1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  // ========== Courses ==========

  describe('useCourses', () => {
    it('should fetch courses with program filter', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'co1', course_name: 'Math' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const { result } = renderHook(() => useCourses('p1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useCreateCourse', () => {
    it('should create course', async () => {
      mockPost.mockResolvedValue({ data: { id: 'co1' } });

      const { result } = renderHook(() => useCreateCourse(), { wrapper });

      await act(async () => {
        result.current.mutate({ course_name: 'Math', course_code: 'MTH101', credit_hours: 3, level: 1 });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useUpdateCourse', () => {
    it('should update course', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'co1' } });

      const { result } = renderHook(() => useUpdateCourse(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'co1', data: { course_name: 'Mathematics' } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });
  });

  describe('useDeleteCourse', () => {
    it('should delete course', async () => {
      mockDelete.mockResolvedValue({ data: {} });

      const { result } = renderHook(() => useDeleteCourse(), { wrapper });

      await act(async () => {
        result.current.mutate('co1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('should handle delete error', async () => {
      mockDelete.mockRejectedValue(new Error('Failed'));

      const { result } = renderHook(() => useDeleteCourse(), { wrapper });

      await act(async () => {
        result.current.mutate('co1');
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });
});
