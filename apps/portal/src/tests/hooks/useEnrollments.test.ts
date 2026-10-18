/**
 * Tests for useEnrollments hooks
 *
 * Tests query and mutation hooks for enrollment management.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock enrollments API
vi.mock('@/lib/api/enrollments', () => ({
  fetchStudentEnrollmentsWithDetails: vi.fn().mockResolvedValue([]),
  fetchClassEnrollmentsWithDetails: vi.fn().mockResolvedValue([]),
  fetchEnrollmentPage: vi.fn().mockResolvedValue({
    data: [],
    meta: { total: 0, page: 1, limit: 25, hasMore: false },
  }),
  fetchClassEnrollmentStats: vi.fn().mockResolvedValue({
    enrolled: 10,
    capacity: 30,
    available: 20,
    percentFull: 33,
  }),
  checkExistingEnrollment: vi.fn().mockResolvedValue(null),
  getClassCapacity: vi.fn().mockResolvedValue(30),
  getActiveEnrollmentCount: vi.fn().mockResolvedValue(10),
  createEnrollmentWithTenant: vi.fn().mockResolvedValue({ id: 'enr1', status: 'enrolled' }),
  getEnrollmentById: vi.fn().mockResolvedValue({
    id: 'enr1',
    status: 'enrolled',
    student_id: 's1',
    class_section_id: 'cs1',
    grade_level_id: 'gl1',
    academic_year_id: 'ay1',
  }),
  updateEnrollmentById: vi.fn().mockResolvedValue({ id: 'enr1', status: 'withdrawn' }),
  completeEnrollment: vi.fn().mockResolvedValue(undefined),
  createTransferEnrollment: vi.fn().mockResolvedValue({ id: 'enr2', status: 'enrolled' }),
  deleteEnrollmentById: vi.fn().mockResolvedValue(undefined),
  bulkEnrollStudents: vi.fn().mockResolvedValue([{ id: 'enr1' }, { id: 'enr2' }]),
  fetchAllTenantEnrollments: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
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
  useAllEnrollments,
  useStudentEnrollments,
  useClassEnrollments,
  useClassEnrollmentPage,
  useClassEnrollmentStats,
  useCreateEnrollment,
  useUpdateEnrollment,
  useTransferStudent,
  useDeleteEnrollment,
} from '@/hooks/useEnrollments';

import * as enrollmentsApi from '@/lib/api/enrollments';

describe('useEnrollments Hooks', () => {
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

  // ========== QUERIES ==========

  describe('useStudentEnrollments', () => {
    it('should fetch student enrollments', async () => {
      const mockData = [{ id: 'enr1', student_id: 's1' }];
      vi.mocked(enrollmentsApi.fetchStudentEnrollmentsWithDetails).mockResolvedValue(mockData as any);

      const { result } = renderHook(() => useStudentEnrollments('s1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual(mockData);
      expect(enrollmentsApi.fetchStudentEnrollmentsWithDetails).toHaveBeenCalledWith('s1', 'tenant1');
    });

    it('should not fetch when studentId is empty', () => {
      const { result } = renderHook(() => useStudentEnrollments(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useClassEnrollments', () => {
    it('should fetch class enrollments', async () => {
      const mockData = [{ id: 'enr1', class_section_id: 'cs1' }];
      vi.mocked(enrollmentsApi.fetchClassEnrollmentsWithDetails).mockResolvedValue(mockData as any);

      const { result } = renderHook(() => useClassEnrollments('cs1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual(mockData);
      expect(enrollmentsApi.fetchClassEnrollmentsWithDetails).toHaveBeenCalledWith('cs1', 'tenant1', 'enrolled');
    });

    it('should not fetch when classId is empty', () => {
      const { result } = renderHook(() => useClassEnrollments(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  // The dashboard counts these rows into its Total/Active/Completed/Withdrawn
  // cards, so a single default page (limit 25) would report the page size as
  // the tenant's enrollment figures.
  describe('useAllEnrollments', () => {
    it('exhausts every server page instead of counting one', async () => {
      const mockData = [{ id: 'enr1' }, { id: 'enr2' }];
      vi.mocked(enrollmentsApi.fetchAllTenantEnrollments).mockResolvedValue(mockData as any);

      const { result } = renderHook(() => useAllEnrollments(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual(mockData);
      expect(enrollmentsApi.fetchAllTenantEnrollments).toHaveBeenCalled();
    });
  });

  describe('useClassEnrollmentPage', () => {
    it('fetches a server page without an active-only status filter', async () => {
      const mockPage = {
        data: [{ id: 'enr1', status: 'withdrawn' }],
        meta: { total: 26, page: 2, limit: 25, hasMore: false },
      };
      vi.mocked(enrollmentsApi.fetchEnrollmentPage).mockResolvedValue(mockPage as any);

      const { result } = renderHook(() => useClassEnrollmentPage('cs1', 2, 25), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual(mockPage);
      expect(enrollmentsApi.fetchEnrollmentPage).toHaveBeenCalledWith({
        classSectionId: 'cs1',
        page: 2,
        limit: 25,
      });
    });
  });

  describe('useClassEnrollmentStats', () => {
    it('should fetch enrollment stats', async () => {
      const { result } = renderHook(() => useClassEnrollmentStats('cs1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({
        enrolled: 10,
        capacity: 30,
        available: 20,
        percentFull: 33,
      });
    });

    it('should not fetch when classId is empty', () => {
      const { result } = renderHook(() => useClassEnrollmentStats(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  // ========== MUTATIONS ==========

  describe('useCreateEnrollment', () => {
    it('should create enrollment successfully', async () => {
      const { result } = renderHook(() => useCreateEnrollment(), { wrapper });

      await act(async () => {
        result.current.mutate({
          student_id: 's1',
          class_section_id: 'cs1',
          grade_level_id: 'gl1',
          academic_year_id: 'ay1',
          term_id: 't1',
          enrollment_date: '2026-01-15',
          status: 'enrolled',
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(enrollmentsApi.createEnrollmentWithTenant).toHaveBeenCalled();
    });

    it('should reject if student already enrolled', async () => {
      vi.mocked(enrollmentsApi.checkExistingEnrollment).mockResolvedValueOnce({ id: 'existing' } as any);

      const { result } = renderHook(() => useCreateEnrollment(), { wrapper });

      await act(async () => {
        result.current.mutate({
          student_id: 's1',
          class_section_id: 'cs1',
          grade_level_id: 'gl1',
          academic_year_id: 'ay1',
          term_id: 't1',
          enrollment_date: '2026-01-15',
          status: 'enrolled',
        });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toContain('already enrolled');
    });

    it('should reject if class is at full capacity', async () => {
      vi.mocked(enrollmentsApi.getActiveEnrollmentCount).mockResolvedValueOnce(30);

      const { result } = renderHook(() => useCreateEnrollment(), { wrapper });

      await act(async () => {
        result.current.mutate({
          student_id: 's1',
          class_section_id: 'cs1',
          grade_level_id: 'gl1',
          academic_year_id: 'ay1',
          term_id: 't1',
          enrollment_date: '2026-01-15',
          status: 'enrolled',
        });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toContain('full capacity');
    });
  });

  describe('useUpdateEnrollment', () => {
    it('should update enrollment', async () => {
      const { result } = renderHook(() => useUpdateEnrollment(), { wrapper });

      await act(async () => {
        result.current.mutate({
          id: 'enr1',
          data: { status: 'withdrawn' },
        });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(enrollmentsApi.updateEnrollmentById).toHaveBeenCalledWith('enr1', 'tenant1', { status: 'withdrawn' });
    });

    it('should throw if update returns null', async () => {
      vi.mocked(enrollmentsApi.updateEnrollmentById).mockResolvedValueOnce(null as any);

      const { result } = renderHook(() => useUpdateEnrollment(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 'enr1', data: { status: 'withdrawn' } });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toContain('not found');
    });
  });

  describe('useTransferStudent', () => {
    it('should transfer student to new class', async () => {
      const { result } = renderHook(() => useTransferStudent(), { wrapper });

      await act(async () => {
        result.current.mutate({ enrollmentId: 'enr1', newClassId: 'cs2' });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // Atomic server transfer — no separate completeEnrollment pre-step; the
      // transfer route is called with the enrollmentId.
      expect(enrollmentsApi.completeEnrollment).not.toHaveBeenCalled();
      expect(enrollmentsApi.createTransferEnrollment).toHaveBeenCalledWith(
        'enr1',
        'cs2',
        expect.anything(),
        'tenant1',
      );
    });

    it('should throw if original enrollment not found', async () => {
      vi.mocked(enrollmentsApi.getEnrollmentById).mockResolvedValueOnce(null as any);

      const { result } = renderHook(() => useTransferStudent(), { wrapper });

      await act(async () => {
        result.current.mutate({ enrollmentId: 'missing', newClassId: 'cs2' });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toContain('not found');
    });
  });

  describe('useDeleteEnrollment', () => {
    it('should delete enrollment', async () => {
      const { result } = renderHook(() => useDeleteEnrollment(), { wrapper });

      await act(async () => {
        result.current.mutate('enr1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(enrollmentsApi.deleteEnrollmentById).toHaveBeenCalledWith('enr1', 'tenant1');
    });
  });
});
