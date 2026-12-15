/**
 * Tests for useAcademicData hooks
 *
 * Tests all CRUD hooks for academic years, terms, programs, class sections, and courses.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock dependencies before importing hooks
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

describe('useAcademicData Hooks', () => {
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

  // ========== ACADEMIC YEARS ==========

  describe('useAcademicYears', () => {
    it('should fetch academic years', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 'ay1', name: '2026' }], meta: { total: 1, limit: 100, hasMore: false, nextCursor: null } } });
      const { result } = renderHook(() => useAcademicYears(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'ay1', name: '2026' }]);
      expect(mockGet).toHaveBeenCalledWith('/academic/years', {
        params: { limit: 100 },
      });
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
      expect(mockPost).toHaveBeenCalledWith('/academic/calendar-years', expect.objectContaining({
        intent_id: expect.any(String),
        name: '2026',
        start_date: '2026-01-01',
        end_date: '2026-12-31',
        is_current: true,
      }));
      // school_id must NOT be sent — the DTO rejects unknown keys (400) and the
      // controller stamps tenant from the JWT.
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body).not.toHaveProperty('school_id');
      expect(body).not.toHaveProperty('tenant_id');
      expect(body).not.toHaveProperty('status');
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

  // ========== TERMS ==========

  describe('useTerms', () => {
    it('should fetch terms', async () => {
      mockGet.mockResolvedValue({ data: { data: [{ id: 't1', name: 'Term 1' }] } });
      const { result } = renderHook(() => useTerms(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 't1', name: 'Term 1' }]);
    });

    it('should pass academic_year_id param when provided', async () => {
      mockGet.mockResolvedValue({ data: [] });
      const { result } = renderHook(() => useTerms('ay1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(mockGet).toHaveBeenCalledWith('/academic/terms', {
        params: { academic_year_id: 'ay1' },
      });
    });

    it('should return empty array for non-array data', async () => {
      mockGet.mockResolvedValue({ data: 'invalid' });
      const { result } = renderHook(() => useTerms(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([]);
    });
  });

  describe('useCreateTerm', () => {
    it('should create term', async () => {
      mockPost.mockResolvedValue({ data: { id: 't1' } });
      const { result } = renderHook(() => useCreateTerm(), { wrapper });

      await act(async () => {
        result.current.mutate({
          academic_year_id: 'ay1',
          name: 'Term 1',
          number: 1,
          start_date: '2026-01-01',
          end_date: '2026-04-01',
          is_current: true,
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // tenant_id must NOT be sent — backend rejects a client tenant_id (400)
      // and stamps it from the JWT instead.
      expect(mockPost).toHaveBeenCalledWith('/academic/terms', expect.objectContaining({
        name: 'Term 1',
      }));
      expect(mockPost.mock.calls[0][1]).not.toHaveProperty('tenant_id');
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
      expect(mockPatch).toHaveBeenCalledWith('/academic/terms/t1', { name: 'Updated Term' });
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
      expect(mockDelete).toHaveBeenCalledWith('/academic/terms/t1');
    });
  });

  // ========== PROGRAMS ==========

  describe('usePrograms', () => {
    it('should fetch and map backend program rows to the simple form shape', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [
            {
              id: 'p1',
              program_name: 'Primary',
              program_code: 'PRIM-01',
              program_type: 'Primary School',
              duration_years: 6,
            },
          ],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const { result } = renderHook(() => usePrograms(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      // Backend program_name/program_type/program_code are surfaced as name/level/code.
      expect(result.current.data?.[0]).toMatchObject({
        id: 'p1',
        name: 'Primary',
        level: 'Primary School',
        code: 'PRIM-01',
        duration_years: 6,
      });
      expect(mockGet).toHaveBeenCalledWith('/academic/program-pages', {
        params: { organizationId: 'school1', page: 1, limit: 100 },
      });
    });

    it('should fail closed for a malformed program page', async () => {
      mockGet.mockResolvedValue({ data: null });
      const { result } = renderHook(() => usePrograms(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.isError).toBe(true);
      expect(result.current.data).toBeUndefined();
      expect(result.current.error).toEqual(
        expect.objectContaining({
          message: 'Academic programs pagination omitted its row array',
        }),
      );
    });
  });

  describe('useCreateProgram', () => {
    it('should map the simple form onto the CreateProgramDto contract', async () => {
      mockPost.mockResolvedValue({ data: { id: 'p1' } });
      const { result } = renderHook(() => useCreateProgram(), { wrapper });

      await act(async () => {
        result.current.mutate({
          name: 'Secondary',
          level: 'Secondary School',
          duration_years: 4,
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // Required program_name/program_type/duration_years are sent; a code is
      // derived; no unknown name/level fields that forbidNonWhitelisted rejects.
      const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
      expect(body).toMatchObject({
        program_name: 'Secondary',
        program_type: 'Secondary School',
        duration_years: 4,
      });
      expect(body.program_code).toEqual(expect.stringMatching(/^SECONDAR-/));
      expect(body).not.toHaveProperty('name');
      expect(body).not.toHaveProperty('level');
    });
  });

  describe('useUpdateProgram', () => {
    it('should map the partial edit onto the UpdateProgramDto contract', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'p1' } });
      const { result } = renderHook(() => useUpdateProgram(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'p1', data: { name: 'Updated', level: 'High School' } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockPatch).toHaveBeenCalledWith('/academic/programs/p1', {
        program_name: 'Updated',
        program_type: 'High School',
      });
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
      expect(mockDelete).toHaveBeenCalledWith('/academic/programs/p1');
    });
  });

  // ========== CLASS SECTIONS ==========

  describe('useClassSections', () => {
    it('should unwrap the paginated { data, meta } envelope', async () => {
      // GET /classes returns a paginated envelope, not a plain array.
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'cs1', name: 'Grade 1A' }],
          meta: { total: 1, page: 1, limit: 25, hasMore: false },
        },
      });
      const { result } = renderHook(() => useClassSections(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'cs1', name: 'Grade 1A' }]);
    });

    it('should reject a plain-array response that cannot prove completeness', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'cs1', name: 'Grade 1A' }] });
      const { result } = renderHook(() => useClassSections(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error).toEqual(expect.objectContaining({
        message: 'Paginated response omitted authoritative page metadata',
      }));
    });

    it('should pass program_id param when provided', async () => {
      mockGet.mockResolvedValue({ data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } });
      const { result } = renderHook(() => useClassSections('p1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(mockGet).toHaveBeenCalledWith('/classes', {
        params: { program_id: 'p1', page: 1, limit: 100 },
      });
    });

    it('should reject malformed non-array response data', async () => {
      mockGet.mockResolvedValue({ data: 'invalid' });
      const { result } = renderHook(() => useClassSections(), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.data).toBeUndefined();
    });
  });

  describe('useCreateClassSection', () => {
    it('should create class section', async () => {
      mockPost.mockResolvedValue({ data: { id: 'cs1' } });
      const { result } = renderHook(() => useCreateClassSection(), { wrapper });

      await act(async () => {
        result.current.mutate({
          school_id: 'school1',
          name: 'Grade 2B',
          code: 'G2B',
          grade_level_id: 'gl1',
          program_id: 'p1',
          capacity: 30,
          academic_year_id: 'ay1',
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockPost).toHaveBeenCalledWith('/classes', expect.objectContaining({
        name: 'Grade 2B',
      }));
    });
  });

  describe('useUpdateClassSection', () => {
    it('should update class section', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'cs1' } });
      const { result } = renderHook(() => useUpdateClassSection(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'cs1', data: { capacity: 35 } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockPatch).toHaveBeenCalledWith('/classes/cs1', { capacity: 35 });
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
      expect(mockDelete).toHaveBeenCalledWith('/classes/cs1');
    });
  });

  // ========== COURSES ==========

  describe('useCourses', () => {
    it('should fetch courses', async () => {
      mockGet.mockResolvedValue({
        data: {
          data: [{ id: 'c1', course_name: 'Math' }],
          meta: { total: 1, page: 1, limit: 100, hasMore: false },
        },
      });
      const { result } = renderHook(() => useCourses(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([
        expect.objectContaining({ id: 'c1', name: 'Math' }),
      ]);
    });

    it('should pass program_id param when provided', async () => {
      mockGet.mockResolvedValue({
        data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
      });
      const { result } = renderHook(() => useCourses('p1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(mockGet).toHaveBeenCalledWith('/academic/courses', {
        params: { program_id: 'p1', page: 1, limit: 100 },
      });
    });

    it('should expose an invalid page contract as an error instead of an empty catalogue', async () => {
      mockGet.mockResolvedValue({ data: {} });
      const { result } = renderHook(() => useCourses(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toBeUndefined();
      expect(result.current.error).toEqual(
        new Error('Course page omitted authoritative pagination metadata'),
      );
    });

    it('REGRESSION INV-TRUTH-004: includes a selector option from row 101', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: Array.from({ length: 100 }, (_, index) => ({
              id: `course-${index + 1}`,
              course_name: `Course ${index + 1}`,
            })),
            meta: { total: 101, page: 1, limit: 100, hasMore: true },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'course-101', course_name: 'Course 101' }],
            meta: { total: 101, page: 2, limit: 100, hasMore: false },
          },
        });
      const { result } = renderHook(() => useCourses(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data?.slice(-1)[0]).toMatchObject({
        id: 'course-101',
        name: 'Course 101',
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/academic/courses', {
        params: { page: 2, limit: 100 },
      });
    });
  });

  describe('useCreateCourse', () => {
    it('should create course', async () => {
      mockPost.mockResolvedValue({ data: { id: 'c1' } });
      const { result } = renderHook(() => useCreateCourse(), { wrapper });

      await act(async () => {
        result.current.mutate({
          course_name: 'Physics',
          course_code: 'PHY',
          credit_hours: 3,
          level: 1,
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockPost).toHaveBeenCalledWith('/academic/courses', expect.objectContaining({
        course_name: 'Physics',
        course_code: 'PHY',
      }));
    });
  });

  describe('useUpdateCourse', () => {
    it('should update course', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'c1' } });
      const { result } = renderHook(() => useUpdateCourse(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'c1', data: { credit_hours: 4 } });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockPatch).toHaveBeenCalledWith('/academic/courses/c1', { credit_hours: 4 });
    });
  });

  describe('useDeleteCourse', () => {
    it('should delete course', async () => {
      mockDelete.mockResolvedValue({ data: {} });
      const { result } = renderHook(() => useDeleteCourse(), { wrapper });

      await act(async () => {
        result.current.mutate('c1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockDelete).toHaveBeenCalledWith('/academic/courses/c1');
    });
  });
});
