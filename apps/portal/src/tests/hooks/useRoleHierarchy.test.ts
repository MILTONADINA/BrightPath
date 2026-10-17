import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    user: { id: 'user-1' },
    profile: { id: 'user-1', school_id: 'school-1', tenant_id: 'tenant-abc' },
  })),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

const { mockFetchUserRoles } = vi.hoisted(() => ({
  mockFetchUserRoles: vi.fn().mockResolvedValue([
    { role: 'admin', role_level: 80, is_hod: false, department_id: null },
    { role: 'teacher', role_level: 40, is_hod: true, department_id: 'dept-1' },
  ]),
}));

vi.mock('@/lib/api/staff', () => ({
  fetchUserRoles: mockFetchUserRoles,
}));

import { useRoleHierarchy } from '@/hooks/useRoleHierarchy';
import { useAuth } from '@/contexts/AuthContext';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useRoleHierarchy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'user-1' },
      profile: { id: 'user-1', school_id: 'school-1', tenant_id: 'tenant-abc' },
    } as never);
    // Restore after clearAllMocks
    mockFetchUserRoles.mockResolvedValue([
      { role: 'admin', role_level: 80, is_hod: false, department_id: null },
      { role: 'teacher', role_level: 40, is_hod: true, department_id: 'dept-1' },
    ]);
  });

  describe('return shape', () => {
    it('returns all expected fields', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current).toHaveProperty('userRoles');
      expect(result.current).toHaveProperty('isLoading');
      expect(result.current).toHaveProperty('hasRole');
      expect(result.current).toHaveProperty('isHOD');
      expect(result.current).toHaveProperty('isHODOfDepartment');
      expect(result.current).toHaveProperty('canAdminister');
      expect(result.current).toHaveProperty('canVerifyGrades');
      expect(result.current).toHaveProperty('canReleaseGrades');
      expect(result.current).not.toHaveProperty('userMaxLevel');
      expect(result.current).not.toHaveProperty('hasMinLevel');
      expect(result.current).not.toHaveProperty('getRoleLevel');
    });
  });

  describe('hasRole', () => {
    it('returns true when user has the role', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.hasRole('admin')).toBe(true);
    });

    it('returns false when user does not have the role', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.hasRole('platform_admin')).toBe(false);
    });
  });

  describe('isHOD', () => {
    it('returns true when user is HOD of any department', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.isHOD()).toBe(true);
    });

    it('returns false when user has no HOD role', async () => {
      mockFetchUserRoles.mockResolvedValue([
        { role: 'admin', role_level: 80, is_hod: false, department_id: null },
      ]);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.isHOD()).toBe(false);
    });
  });

  describe('isHODOfDepartment', () => {
    it('returns true when user is HOD of specific department', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.isHODOfDepartment('dept-1')).toBe(true);
    });

    it('returns false for department user is not HOD of', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.isHODOfDepartment('dept-99')).toBe(false);
    });
  });

  describe('permission helpers', () => {
    it('canAdminister follows an explicit role even when rank is low', async () => {
      mockFetchUserRoles.mockResolvedValue([{ role: 'admin' }]);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canAdminister()).toBe(true);
    });

    it('canAdminister rejects an unlisted role even when rank is high', async () => {
      mockFetchUserRoles.mockResolvedValue([{ role: 'teacher' }]);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canAdminister()).toBe(false);
    });

    it('canVerifyGrades admits declared verifier roles', async () => {
      mockFetchUserRoles.mockResolvedValue([{ role: 'exam_officer' }]);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canVerifyGrades()).toBe(true);
    });

    it('canReleaseGrades admits the release route roles', async () => {
      mockFetchUserRoles.mockResolvedValue([{ role: 'principal' }]);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canReleaseGrades()).toBe(true);
    });

    it('canReleaseGrades denies a highly ranked role the route does not grant', async () => {
      mockFetchUserRoles.mockResolvedValue([
        { role: 'class_teacher', role_level: 100 },
      ]);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canReleaseGrades()).toBe(false);
    });
  });
});
