/**
 * Tests for useHODAssignment hook
 *
 * Tests useAssignHOD mutation and useHODAssignments query
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
const mockAssignHOD = vi.fn().mockResolvedValue({ success: true });
const mockFetchHODAssignments = vi.fn().mockResolvedValue([
  { id: 'hod-1', departmentId: 'd1', staffId: 's1' },
]);

vi.mock('@/lib/api/staff', () => ({
  assignHOD: (...args: unknown[]) => mockAssignHOD(...args),
  fetchHODAssignments: (...args: unknown[]) => mockFetchHODAssignments(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1', school_id: 'school1', email: 'test@test.com' },
    user: { id: 'user1' },
    roles: [],
    hasRole: vi.fn(),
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

import { useAssignHOD, useHODAssignments } from '@/hooks/useHODAssignment';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { toast } from 'sonner';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('useHODAssignment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssignHOD.mockResolvedValue({ success: true });
    mockFetchHODAssignments.mockResolvedValue([
      { id: 'hod-1', departmentId: 'd1', staffId: 's1' },
    ]);
  });

  // ---------- useAssignHOD ----------
  describe('useAssignHOD', () => {
    it('calls assignHOD API on mutate', async () => {
      const { result } = renderHook(() => useAssignHOD(), {
        wrapper: createWrapper(),
      });

      await act(async () => {
        await result.current.mutateAsync({
          departmentId: 'dept-1',
          newHodId: 'staff-1',
          reason: 'New HOD',
        });
      });

      expect(requirePermission).toHaveBeenCalledWith('user1', 'update', 'staff');
      expect(mockAssignHOD).toHaveBeenCalledWith('dept-1', 'staff-1', 'New HOD');
      expect(logAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'hod.assigned',
          entityType: 'department',
          entityId: 'dept-1',
        })
      );
    });

    it('shows success toast on success', async () => {
      const { result } = renderHook(() => useAssignHOD(), {
        wrapper: createWrapper(),
      });

      await act(async () => {
        await result.current.mutateAsync({
          departmentId: 'dept-1',
          newHodId: 'staff-1',
        });
      });

      expect(toast.success).toHaveBeenCalledWith('HOD assigned successfully');
    });

    it('shows error toast on failure', async () => {
      mockAssignHOD.mockRejectedValue(new Error('Assignment failed'));

      const { result } = renderHook(() => useAssignHOD(), {
        wrapper: createWrapper(),
      });

      await act(async () => {
        try {
          await result.current.mutateAsync({
            departmentId: 'dept-1',
            newHodId: 'staff-1',
          });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith('Failed to assign HOD', {
        description: 'Assignment failed',
      });
    });
  });

  // ---------- useHODAssignments ----------
  describe('useHODAssignments', () => {
    it('narrows to a single department when a departmentId is provided', async () => {
      const { result } = renderHook(() => useHODAssignments('dept-1'), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockFetchHODAssignments).toHaveBeenCalledWith('dept-1');
      expect(result.current.data).toEqual([
        { id: 'hod-1', departmentId: 'd1', staffId: 's1' },
      ]);
    });

    it('fetches all tenant assignments (no filter) when called with no argument', async () => {
      const { result } = renderHook(() => useHODAssignments(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockFetchHODAssignments).toHaveBeenCalledWith(undefined);
      expect(result.current.data).toEqual([
        { id: 'hod-1', departmentId: 'd1', staffId: 's1' },
      ]);
    });
  });
});
