/**
 * Tests for useParentStudentLinks hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchStudentParentLinks = vi.fn();
const mockFetchParentStudentLinks = vi.fn();
const mockCheckParentStudentLinkExists = vi.fn();
const mockUnsetPrimaryLinksForStudent = vi.fn();
const mockCreateParentStudentLink = vi.fn();
const mockUpdateParentStudentLink = vi.fn();
const mockDeleteParentStudentLink = vi.fn();

vi.mock('@/lib/api/guardians', () => ({
  fetchStudentParentLinks: (...args: unknown[]) => mockFetchStudentParentLinks(...args),
  fetchParentStudentLinks: (...args: unknown[]) => mockFetchParentStudentLinks(...args),
  checkParentStudentLinkExists: (...args: unknown[]) =>
    mockCheckParentStudentLinkExists(...args),
  unsetPrimaryLinksForStudent: (...args: unknown[]) =>
    mockUnsetPrimaryLinksForStudent(...args),
  createParentStudentLink: (...args: unknown[]) => mockCreateParentStudentLink(...args),
  updateParentStudentLink: (...args: unknown[]) => mockUpdateParentStudentLink(...args),
  deleteParentStudentLink: (...args: unknown[]) => mockDeleteParentStudentLink(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// Dynamic imports used inside mutation fns
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  useStudentParentLinks,
  useParentStudentLinks,
  useCreateParentStudentLink,
  useUpdateParentStudentLink,
  useDeleteParentStudentLink,
} from '@/hooks/useParentStudentLinks';
import { toast } from 'sonner';

describe('useParentStudentLinks hooks', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('useStudentParentLinks', () => {
    it('fetches parent links for a student', async () => {
      const links = [
        { id: 'link-1', parent_id: 'parent-1', student_id: 'student-1', relationship: 'mother' },
      ];
      mockFetchStudentParentLinks.mockResolvedValue(links);

      const { result } = renderHook(() => useStudentParentLinks('student-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(links);
      expect(mockFetchStudentParentLinks).toHaveBeenCalledWith('student-1', 'tenant-1');
    });
  });

  describe('useParentStudentLinks', () => {
    it('fetches student links for a parent', async () => {
      const links = [
        { id: 'link-1', parent_id: 'parent-1', student_id: 'student-1', relationship: 'father' },
      ];
      mockFetchParentStudentLinks.mockResolvedValue(links);

      const { result } = renderHook(() => useParentStudentLinks('parent-1'), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.data).toEqual(links);
      expect(mockFetchParentStudentLinks).toHaveBeenCalledWith('parent-1', 'tenant-1');
    });
  });

  describe('useCreateParentStudentLink', () => {
    it('creates link when it does not already exist', async () => {
      mockCheckParentStudentLinkExists.mockResolvedValue(false);
      mockCreateParentStudentLink.mockResolvedValue({
        id: 'link-new',
        parent_id: 'parent-1',
        student_id: 'student-1',
      });

      const { result } = renderHook(() => useCreateParentStudentLink(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          parent_id: 'parent-1',
          student_id: 'student-1',
          relationship: 'mother',
          is_primary: false,
        });
      });

      expect(mockCreateParentStudentLink).toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith('Parent-student relationship created');
    });

    it('throws when link already exists', async () => {
      mockCheckParentStudentLinkExists.mockResolvedValue(true);

      const { result } = renderHook(() => useCreateParentStudentLink(), { wrapper });

      await act(async () => {
        await expect(
          result.current.mutateAsync({
            parent_id: 'parent-1',
            student_id: 'student-1',
            relationship: 'mother',
            is_primary: false,
          }),
        ).rejects.toThrow('Parent-student relationship already exists');
      });
      expect(mockCreateParentStudentLink).not.toHaveBeenCalled();
    });

    it('unsets primary links when is_primary is true', async () => {
      mockCheckParentStudentLinkExists.mockResolvedValue(false);
      mockUnsetPrimaryLinksForStudent.mockResolvedValue(undefined);
      mockCreateParentStudentLink.mockResolvedValue({ id: 'link-new' });

      const { result } = renderHook(() => useCreateParentStudentLink(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          parent_id: 'parent-1',
          student_id: 'student-1',
          relationship: 'mother',
          is_primary: true,
        });
      });

      expect(mockUnsetPrimaryLinksForStudent).toHaveBeenCalledWith(
        'student-1',
        'tenant-1',
        'parent-1'
      );
    });

    it('shows error toast on create failure', async () => {
      mockCheckParentStudentLinkExists.mockResolvedValue(false);
      mockCreateParentStudentLink.mockRejectedValue(new Error('DB error'));

      const { result } = renderHook(() => useCreateParentStudentLink(), { wrapper });

      await act(async () => {
        try {
          await result.current.mutateAsync({
            parent_id: 'parent-1',
            student_id: 'student-1',
            relationship: 'mother',
            is_primary: false,
          });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith(
        'Failed to create relationship: DB error'
      );
    });
  });

  describe('useUpdateParentStudentLink', () => {
    it('updates link successfully', async () => {
      mockUpdateParentStudentLink.mockResolvedValue({ id: 'link-1', relationship: 'guardian' });

      const { result } = renderHook(() => useUpdateParentStudentLink(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          id: 'link-1',
          data: { relationship: 'guardian' },
        });
      });

      expect(mockUpdateParentStudentLink).toHaveBeenCalledWith(
        'link-1',
        { relationship: 'guardian' },
        'tenant-1'
      );
      expect(toast.success).toHaveBeenCalledWith('Relationship updated');
    });

    it('delegates primary-unset to the backend on is_primary update (no client-side unset)', async () => {
      mockUpdateParentStudentLink.mockResolvedValue({ id: 'link-1', is_primary: true });

      const { result } = renderHook(() => useUpdateParentStudentLink(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({
          id: 'link-1',
          data: { is_primary: true },
        });
      });

      // The backend (updateStudentGuardianLink) handles single-primary atomically,
      // so the hook must not perform a separate client-side unset.
      expect(mockUnsetPrimaryLinksForStudent).not.toHaveBeenCalled();
      expect(mockUpdateParentStudentLink).toHaveBeenCalledWith(
        'link-1',
        { is_primary: true },
        'tenant-1'
      );
    });
  });

  describe('useDeleteParentStudentLink', () => {
    it('deletes link and shows success toast', async () => {
      mockDeleteParentStudentLink.mockResolvedValue(undefined);

      const { result } = renderHook(() => useDeleteParentStudentLink(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync('link-1');
      });

      expect(mockDeleteParentStudentLink).toHaveBeenCalledWith('link-1', 'tenant-1');
      expect(toast.success).toHaveBeenCalledWith('Relationship removed');
    });

    it('shows error toast on delete failure', async () => {
      mockDeleteParentStudentLink.mockRejectedValue(new Error('Delete failed'));

      const { result } = renderHook(() => useDeleteParentStudentLink(), { wrapper });

      await act(async () => {
        try {
          await result.current.mutateAsync('link-1');
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith('Failed to remove relationship: Delete failed');
    });
  });
});
