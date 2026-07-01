/**
 * Tests for hooks/queries/useStudentServices.ts
 *
 * Tests useStudents, useStudent, useStudentStats, useCreateStudent,
 * useUpdateStudent, useDeleteStudent, useBulkImportStudents,
 * useUpdateStudentStatus.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ---------- mocks ----------

const mockFetchStudents = vi.fn();
const mockFetchStudentById = vi.fn();
const mockGetStudentStats = vi.fn();
const mockCreateStudent = vi.fn();
const mockUpdateStudent = vi.fn();
const mockSetStudentStatus = vi.fn();
const mockDeleteStudent = vi.fn();
const mockBulkImportStudents = vi.fn();

vi.mock('@/lib/api/students', () => ({
  fetchStudents: (...args: unknown[]) => mockFetchStudents(...args),
  fetchStudentById: (...args: unknown[]) => mockFetchStudentById(...args),
  getStudentStats: (...args: unknown[]) => mockGetStudentStats(...args),
  createStudent: (...args: unknown[]) => mockCreateStudent(...args),
  updateStudent: (...args: unknown[]) => mockUpdateStudent(...args),
  setStudentStatus: (...args: unknown[]) => mockSetStudentStatus(...args),
  deleteStudent: (...args: unknown[]) => mockDeleteStudent(...args),
  bulkImportStudents: (...args: unknown[]) => mockBulkImportStudents(...args),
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
  }),
}));

import {
  useStudents,
  useStudent,
  useStudentStats,
  useCreateStudent,
  useUpdateStudent,
  useDeleteStudent,
  useBulkImportStudents,
  useUpdateStudentStatus,
} from '@/hooks/queries/useStudentServices';
import { toast } from 'sonner';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useStudentServices', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ========== useStudents ==========
  describe('useStudents', () => {
    it('fetches students list', async () => {
      mockFetchStudents.mockResolvedValueOnce({ data: [{ id: 's1' }], total: 1 });

      const { result } = renderHook(() => useStudents(), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchStudents).toHaveBeenCalledWith({});
    });

    it('passes params to API', async () => {
      mockFetchStudents.mockResolvedValueOnce({ data: [], total: 0 });

      const params = { search: 'john', page: 1, limit: 10 };
      const { result } = renderHook(() => useStudents(params as any), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchStudents).toHaveBeenCalledWith(params);
    });
  });

  // ========== useStudent ==========
  describe('useStudent', () => {
    it('fetches single student by ID', async () => {
      mockFetchStudentById.mockResolvedValueOnce({ id: 's1', first_name: 'John' });

      const { result } = renderHook(() => useStudent('s1'), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchStudentById).toHaveBeenCalledWith('s1');
    });

    it('does not fetch when id is empty', () => {
      const { result } = renderHook(() => useStudent(''), { wrapper: createWrapper() });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  // ========== useStudentStats ==========
  describe('useStudentStats', () => {
    it('fetches student stats', async () => {
      mockGetStudentStats.mockResolvedValueOnce({ total: 100 });

      const { result } = renderHook(() => useStudentStats('org1'), { wrapper: createWrapper() });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockGetStudentStats).toHaveBeenCalledWith('org1');
    });
  });

  // ========== useCreateStudent ==========
  describe('useCreateStudent', () => {
    it('creates student successfully', async () => {
      mockCreateStudent.mockResolvedValueOnce({ id: 's1', first_name: 'Jane' });

      const { result } = renderHook(() => useCreateStudent(), { wrapper: createWrapper() });

      result.current.mutate({ first_name: 'Jane', last_name: 'Doe' } as any);

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockCreateStudent).toHaveBeenCalledWith(expect.objectContaining({ first_name: 'Jane' }));
      expect(toast.success).toHaveBeenCalledWith('Student created');
    });

    it('shows error toast on failure', async () => {
      mockCreateStudent.mockRejectedValueOnce(new Error('Duplicate admission number'));

      const { result } = renderHook(() => useCreateStudent(), { wrapper: createWrapper() });

      result.current.mutate({ first_name: 'Jane', last_name: 'Doe' } as any);

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith('Duplicate admission number');
    });
  });

  // ========== useUpdateStudent ==========
  describe('useUpdateStudent', () => {
    it('updates student successfully', async () => {
      mockUpdateStudent.mockResolvedValueOnce({ id: 's1', first_name: 'Updated' });

      const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() });

      result.current.mutate({ id: 's1', data: { first_name: 'Updated' } as any });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(toast.success).toHaveBeenCalledWith('Student updated');
    });

    it('shows error toast on failure', async () => {
      mockUpdateStudent.mockRejectedValueOnce(new Error('Not found'));

      const { result } = renderHook(() => useUpdateStudent(), { wrapper: createWrapper() });

      result.current.mutate({ id: 's1', data: {} as any });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith('Not found');
    });
  });

  // ========== useDeleteStudent ==========
  describe('useDeleteStudent', () => {
    it('deletes student successfully', async () => {
      mockDeleteStudent.mockResolvedValueOnce(undefined);

      const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() });

      result.current.mutate('s1');

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockDeleteStudent).toHaveBeenCalledWith('s1');
      expect(toast.success).toHaveBeenCalledWith('Student removed');
    });

    it('shows error toast on failure', async () => {
      mockDeleteStudent.mockRejectedValueOnce(new Error('Cannot delete'));

      const { result } = renderHook(() => useDeleteStudent(), { wrapper: createWrapper() });

      result.current.mutate('s1');

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith('Cannot delete');
    });
  });

  // ========== useBulkImportStudents ==========
  describe('useBulkImportStudents', () => {
    it('imports students successfully', async () => {
      mockBulkImportStudents.mockResolvedValueOnce({ success: 2, failed: 0 });

      const { result } = renderHook(() => useBulkImportStudents(), { wrapper: createWrapper() });

      result.current.mutate([
        { first_name: 'A', last_name: 'B' },
        { first_name: 'C', last_name: 'D' },
      ] as any);

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(toast.success).toHaveBeenCalledWith('2 students imported');
    });

    it('shows error toast on failure', async () => {
      mockBulkImportStudents.mockRejectedValueOnce(new Error('CSV parse error'));

      const { result } = renderHook(() => useBulkImportStudents(), { wrapper: createWrapper() });

      result.current.mutate([] as any);

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith('CSV parse error');
    });
  });

  // ========== useUpdateStudentStatus ==========
  describe('useUpdateStudentStatus', () => {
    it('updates student status via the dedicated status endpoint', async () => {
      mockSetStudentStatus.mockResolvedValueOnce({ id: 's1', current_status: 'suspended' });

      const { result } = renderHook(() => useUpdateStudentStatus(), { wrapper: createWrapper() });

      result.current.mutate({ studentId: 's1', status: 'suspended' });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // Must hit setStudentStatus (PATCH /students/:id/status), NOT the general
      // updateStudent which 400s on non-whitelisted current_status.
      expect(mockSetStudentStatus).toHaveBeenCalledWith('s1', 'suspended');
      expect(mockUpdateStudent).not.toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith('Student marked as suspended');
    });

    it('shows error toast on failure', async () => {
      mockSetStudentStatus.mockRejectedValueOnce(new Error('Status update failed'));

      const { result } = renderHook(() => useUpdateStudentStatus(), { wrapper: createWrapper() });

      result.current.mutate({ studentId: 's1', status: 'graduated' });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith('Status update failed');
    });
  });
});
