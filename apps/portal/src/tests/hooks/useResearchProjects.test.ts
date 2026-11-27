import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    profile: { id: 'user-1', tenant_id: 'tenant-abc' },
  })),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

const {
  mockFetchResearchProjects,
  mockFetchStaffSupervisors,
  mockFetchProgramEnrollments,
  mockSaveResearchProject,
  mockDeleteResearchProject,
} = vi.hoisted(() => ({
  mockFetchResearchProjects: vi.fn().mockResolvedValue([
    { id: 'rp1', title: 'Climate Study', tenant_id: 'tenant-abc' },
  ]),
  mockFetchStaffSupervisors: vi.fn().mockResolvedValue([
    { id: 'sup1', profiles: { full_name: 'Dr. Smith' } },
  ]),
  mockFetchProgramEnrollments: vi.fn().mockResolvedValue([
    { id: 'pe1', registration_number: 'REG-1', programs: { program_name: 'BSc Computer Science' } },
  ]),
  mockSaveResearchProject: vi.fn().mockResolvedValue({ id: 'rp2', title: 'New Project' }),
  mockDeleteResearchProject: vi.fn().mockResolvedValue({ deleted: true }),
}));

vi.mock('@/lib/api/admin', () => ({
  fetchResearchProjects: mockFetchResearchProjects,
  fetchStaffSupervisors: mockFetchStaffSupervisors,
  fetchProgramEnrollments: mockFetchProgramEnrollments,
  saveResearchProject: mockSaveResearchProject,
  deleteResearchProject: mockDeleteResearchProject,
}));

import {
  useResearchProjects,
  useStaffSupervisors,
  useProgramEnrollments,
  useSaveResearchProject,
  useDeleteResearchProject,
} from '@/hooks/useResearchProjects';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useResearchProjects hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      profile: { id: 'user-1', tenant_id: 'tenant-abc' },
    } as never);
    // Restore implementations after clearAllMocks
    mockFetchResearchProjects.mockResolvedValue([
      { id: 'rp1', title: 'Climate Study', tenant_id: 'tenant-abc' },
    ]);
    mockFetchStaffSupervisors.mockResolvedValue([{ id: 'sup1', profiles: { full_name: 'Dr. Smith' } }]);
    mockFetchProgramEnrollments.mockResolvedValue([
      { id: 'pe1', registration_number: 'REG-1', programs: { program_name: 'BSc Computer Science' } },
    ]);
    mockSaveResearchProject.mockResolvedValue({ id: 'rp2', title: 'New Project' });
    mockDeleteResearchProject.mockResolvedValue({ deleted: true });
  });

  // =========================================================================
  // useResearchProjects
  // =========================================================================
  describe('useResearchProjects', () => {
    it('fetches research projects when tenant_id present', async () => {
      const { result } = renderHook(() => useResearchProjects(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toHaveLength(1);
      expect(result.current.data?.[0].title).toBe('Climate Study');
    });

    it('is disabled when no tenant_id', () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useResearchProjects(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.data).toBeUndefined();
      expect(mockFetchResearchProjects).not.toHaveBeenCalled();
    });

    it('calls fetchResearchProjects with tenant_id', async () => {
      renderHook(() => useResearchProjects(), { wrapper: makeWrapper() });
      await act(async () => {});
      expect(mockFetchResearchProjects).toHaveBeenCalledWith('tenant-abc');
    });
  });

  // =========================================================================
  // useStaffSupervisors
  // =========================================================================
  describe('useStaffSupervisors', () => {
    it('fetches staff supervisors', async () => {
      const { result } = renderHook(() => useStaffSupervisors(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data?.[0].profiles?.full_name).toBe('Dr. Smith');
    });

    it('is disabled when no tenant_id', () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useStaffSupervisors(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.data).toBeUndefined();
    });
  });

  // =========================================================================
  // useProgramEnrollments
  // =========================================================================
  describe('useProgramEnrollments', () => {
    it('fetches program enrollments', async () => {
      const { result } = renderHook(() => useProgramEnrollments(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data?.[0].programs?.program_name).toBe('BSc Computer Science');
    });
  });

  // =========================================================================
  // useSaveResearchProject
  // =========================================================================
  describe('useSaveResearchProject', () => {
    it('calls saveResearchProject for new project', async () => {
      const { result } = renderHook(() => useSaveResearchProject(false), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          data: { title: 'New Study', abstract: 'About X' } as never,
          existingId: undefined,
        });
      });

      await act(async () => {});
      expect(mockSaveResearchProject).toHaveBeenCalledWith(
        'tenant-abc',
        expect.objectContaining({ title: 'New Study' }),
        undefined
      );
    });

    it('shows "Project created" toast for new project', async () => {
      const { result } = renderHook(() => useSaveResearchProject(false), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ data: { title: 'New Study' } as never });
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith('Project created');
    });

    it('shows "Project updated" toast when editing', async () => {
      const { result } = renderHook(() => useSaveResearchProject(true), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({
          data: { title: 'Updated Study' } as never,
          existingId: 'rp1',
        });
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith('Project updated');
    });

    it('shows error toast on failure', async () => {
      mockSaveResearchProject.mockRejectedValue(new Error('Save failed'));

      const { result } = renderHook(() => useSaveResearchProject(false), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ data: { title: 'Study' } as never });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalledWith('Save failed');
    });

    it('throws when not authenticated', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useSaveResearchProject(false), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate({ data: { title: 'Study' } as never });
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // useDeleteResearchProject
  // =========================================================================
  describe('useDeleteResearchProject', () => {
    it('calls deleteResearchProject with the id', async () => {
      const { result } = renderHook(() => useDeleteResearchProject(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate('rp1');
      });

      await act(async () => {});
      expect(mockDeleteResearchProject).toHaveBeenCalledWith('rp1');
    });

    it('shows success toast on delete', async () => {
      const { result } = renderHook(() => useDeleteResearchProject(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate('rp1');
      });

      await act(async () => {});
      expect(toast.success).toHaveBeenCalledWith('Project deleted');
    });

    it('shows error toast on failure', async () => {
      mockDeleteResearchProject.mockRejectedValue(new Error('Delete failed'));

      const { result } = renderHook(() => useDeleteResearchProject(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {
        result.current.mutate('rp1');
      });

      await act(async () => {});
      expect(toast.error).toHaveBeenCalledWith('Delete failed');
    });
  });
});
