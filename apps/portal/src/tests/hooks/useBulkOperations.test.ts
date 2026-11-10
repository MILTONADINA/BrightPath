/**
 * Tests for useBulkOperations hook
 *
 * Tests useBulkEnrollStudents, useBulkGenerateInvoices,
 * useBulkUpdateGrades, useBulkPromoteStudents.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ---------- mocks ----------

const mockBulkEnrollWithAuth = vi.fn();
const mockBulkPromoteWithAuth = vi.fn();
const mockBulkGenerateInvoices = vi.fn();
const mockBulkUpdateGrades = vi.fn();

vi.mock('@/lib/api/enrollments', () => ({
  bulkEnrollWithAuth: (...args: unknown[]) => mockBulkEnrollWithAuth(...args),
  bulkPromoteWithAuth: (...args: unknown[]) => mockBulkPromoteWithAuth(...args),
}));

vi.mock('@/lib/api/financial', () => ({
  bulkGenerateInvoices: (...args: unknown[]) => mockBulkGenerateInvoices(...args),
}));

vi.mock('@/lib/api/grades', () => ({
  bulkUpdateGrades: (...args: unknown[]) => mockBulkUpdateGrades(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  }),
}));

import {
  useBulkEnrollStudents,
  useBulkGenerateInvoices,
  useBulkUpdateGrades,
  useBulkPromoteStudents,
} from '@/hooks/useBulkOperations';
import { toast } from 'sonner';
import { AxiosError } from 'axios';
import { STALE_GRADE_WRITE_MESSAGE } from '@/lib/api/grades/grade-base-version';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useBulkOperations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== useBulkEnrollStudents ==========
  describe('useBulkEnrollStudents', () => {
    it('enrolls students successfully', async () => {
      mockBulkEnrollWithAuth.mockResolvedValueOnce({
        success: 2,
        failed: 0,
        outcomes: [
          { requestedId: 's1', status: 'succeeded' },
          { requestedId: 's2', status: 'succeeded' },
        ],
      });

      const { result } = renderHook(() => useBulkEnrollStudents(), { wrapper: createWrapper() });

      result.current.mutate({
        studentIds: ['s1', 's2'],
        classSectionId: 'cs1',
        gradeLevelId: 'gl1',
        academicYearId: 'ay1',
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockBulkEnrollWithAuth).toHaveBeenCalledWith(['s1', 's2'], 'cs1', 'gl1', 'ay1');
    });

    it('shows error toast on failure', async () => {
      mockBulkEnrollWithAuth.mockRejectedValueOnce(new Error('Enrollment failed'));

      const { result } = renderHook(() => useBulkEnrollStudents(), { wrapper: createWrapper() });

      result.current.mutate({
        studentIds: ['s1'],
        classSectionId: 'cs1',
        gradeLevelId: 'gl1',
        academicYearId: 'ay1',
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Enrollment failed'));
    });
  });

  // ========== useBulkGenerateInvoices ==========
  describe('useBulkGenerateInvoices', () => {
    it('generates invoices successfully', async () => {
      mockBulkGenerateInvoices.mockResolvedValueOnce({
        created: 3,
        success: 3,
        failed: 0,
        outcomes: ['s1', 's2', 's3'].map((requestedId) => ({ requestedId, status: 'succeeded' })),
      });

      const { result } = renderHook(() => useBulkGenerateInvoices(), { wrapper: createWrapper() });

      result.current.mutate({
        studentIds: ['s1', 's2', 's3'],
        academicYearId: 'ay1',
        termId: 't1',
        feeStructureIds: ['fs1'],
        dueDate: '2025-12-31',
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // Body must match BulkInvoiceDto: academicYearId + feeStructureIds required.
      expect(mockBulkGenerateInvoices).toHaveBeenCalledWith({
        studentIds: ['s1', 's2', 's3'],
        academicYearId: 'ay1',
        termId: 't1',
        feeStructureIds: ['fs1'],
        dueDate: '2025-12-31',
      });
      // Toast reads the canonical committed count.
      expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('3 invoices'));
    });

    it('shows error toast on failure', async () => {
      mockBulkGenerateInvoices.mockRejectedValueOnce(new Error('Invoice gen failed'));

      const { result } = renderHook(() => useBulkGenerateInvoices(), { wrapper: createWrapper() });

      result.current.mutate({
        studentIds: ['s1'],
        academicYearId: 'ay1',
        termId: 't1',
        feeStructureIds: ['fs1'],
        dueDate: '2025-12-31',
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Invoice gen failed'));
    });
  });

  // ========== useBulkUpdateGrades ==========
  describe('useBulkUpdateGrades', () => {
    it('updates grades successfully', async () => {
      mockBulkUpdateGrades.mockResolvedValueOnce({ success: 2, failed: 0 });

      const { result } = renderHook(() => useBulkUpdateGrades(), { wrapper: createWrapper() });

      result.current.mutate({
        grades: [
          { student_id: 's1', subject_id: 'sub1', assessment_id: 'a1', term_id: 't1', class_id: 'c1', marks_obtained: 85, max_marks: 100 },
          { student_id: 's2', subject_id: 'sub1', assessment_id: 'a1', term_id: 't1', class_id: 'c1', marks_obtained: 90, max_marks: 100 },
        ],
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // hook stamps the caller's tenant_id onto every element
      expect(mockBulkUpdateGrades).toHaveBeenCalledWith([
        expect.objectContaining({ student_id: 's1', tenant_id: 'tenant1' }),
        expect.objectContaining({ student_id: 's2', tenant_id: 'tenant1' }),
      ]);
      expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('2 grades'));
    });

    it('shows error toast on failure', async () => {
      mockBulkUpdateGrades.mockRejectedValueOnce(new Error('Grade update failed'));

      const { result } = renderHook(() => useBulkUpdateGrades(), { wrapper: createWrapper() });

      result.current.mutate({ grades: [] });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Grade update failed'));
    });

    it('refuses a stale base version: says nothing was saved, refetches grades, and does not report a generic failure', async () => {
      mockBulkUpdateGrades.mockRejectedValueOnce(
        new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
          status: 409,
          statusText: 'Conflict',
          headers: {},
          config: {} as never,
          data: { error: { code: 'GRADE.STALE_BASE_VERSION' } },
        } as never),
      );
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });
      const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: queryClient }, children);

      const { result } = renderHook(() => useBulkUpdateGrades(), { wrapper });
      result.current.mutate({ grades: [] });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith(STALE_GRADE_WRITE_MESSAGE);
      expect(toast.error).not.toHaveBeenCalledWith(expect.stringContaining('Bulk grade update failed'));
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['grades'] });
    });
  });

  // ========== useBulkPromoteStudents ==========
  describe('useBulkPromoteStudents', () => {
    it('promotes students successfully', async () => {
      mockBulkPromoteWithAuth.mockResolvedValueOnce({
        success: 1,
        failed: 1,
        outcomes: [
          { requestedId: 'e1', status: 'succeeded' },
          { requestedId: 'e2', status: 'failed', reason: 'Capacity reached' },
        ],
      });

      const { result } = renderHook(() => useBulkPromoteStudents(), { wrapper: createWrapper() });

      result.current.mutate({
        enrollmentIds: ['e1', 'e2'],
        newClassSectionId: 'cs2',
        newGradeLevelId: 'gl2',
        newAcademicYearId: 'ay2',
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockBulkPromoteWithAuth).toHaveBeenCalledWith(['e1', 'e2'], 'cs2', 'gl2', 'ay2');
      expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('1 promoted'));
    });

    it('shows error toast on failure', async () => {
      mockBulkPromoteWithAuth.mockRejectedValueOnce(new Error('Promotion failed'));

      const { result } = renderHook(() => useBulkPromoteStudents(), { wrapper: createWrapper() });

      result.current.mutate({
        enrollmentIds: ['e1'],
        newClassSectionId: 'cs2',
        newGradeLevelId: 'gl2',
        newAcademicYearId: 'ay2',
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Promotion failed'));
    });
  });
});
