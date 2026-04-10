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

const { mockFetchUserMaxRoleLevel, mockFetchUserRoles } = vi.hoisted(() => ({
  mockFetchUserMaxRoleLevel: vi.fn().mockResolvedValue(80),
  mockFetchUserRoles: vi.fn().mockResolvedValue([
    { role: 'admin', role_level: 80, is_hod: false, department_id: null },
    { role: 'teacher', role_level: 40, is_hod: true, department_id: 'dept-1' },
  ]),
}));

vi.mock('@/lib/api/staff', () => ({
  fetchUserMaxRoleLevel: mockFetchUserMaxRoleLevel,
  fetchUserRoles: mockFetchUserRoles,
}));

vi.mock('@/lib/rbac-constants', () => ({
  ROLE_HIERARCHY: {
    student: 10,
    parent: 10,
    teacher: 40,
    hod: 60,
    admin: 80,
    principal: 70,
    platform_admin: 100,
  },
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
    mockFetchUserMaxRoleLevel.mockResolvedValue(80);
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

      expect(result.current).toHaveProperty('roleHierarchy');
      expect(result.current).toHaveProperty('userMaxLevel');
      expect(result.current).toHaveProperty('userRoles');
      expect(result.current).toHaveProperty('isLoading');
      expect(result.current).toHaveProperty('hasMinLevel');
      expect(result.current).toHaveProperty('hasRole');
      expect(result.current).toHaveProperty('isHOD');
      expect(result.current).toHaveProperty('isHODOfDepartment');
      expect(result.current).toHaveProperty('getRoleLevel');
      expect(result.current).toHaveProperty('canAdminister');
      expect(result.current).toHaveProperty('canVerifyGrades');
      expect(result.current).toHaveProperty('canReleaseGrades');
    });
  });

  describe('roleHierarchy', () => {
    it('returns role hierarchy from constants', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.roleHierarchy).toBeDefined();
      expect(Array.isArray(result.current.roleHierarchy)).toBe(true);
    });

    it('includes expected roles', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      const roles = result.current.roleHierarchy?.map((r) => r.role) ?? [];
      expect(roles).toContain('admin');
      expect(roles).toContain('teacher');
    });
  });

  describe('userMaxLevel', () => {
    it('returns fetched max role level', async () => {
      mockFetchUserMaxRoleLevel.mockResolvedValue(80);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.userMaxLevel).toBe(80);
    });

    it('defaults to 0 when no user/school', async () => {
      vi.mocked(useAuth).mockReturnValue({
        user: null,
        profile: { id: 'u1', school_id: null },
      } as never);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.userMaxLevel).toBe(0);
    });
  });

  describe('hasMinLevel', () => {
    it('returns true when userMaxLevel >= minLevel', async () => {
      mockFetchUserMaxRoleLevel.mockResolvedValue(80);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.hasMinLevel(80)).toBe(true);
      expect(result.current.hasMinLevel(40)).toBe(true);
    });

    it('returns false when userMaxLevel < minLevel', async () => {
      mockFetchUserMaxRoleLevel.mockResolvedValue(40);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.hasMinLevel(80)).toBe(false);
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

  describe('getRoleLevel', () => {
    it('returns the correct level for a known role', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.getRoleLevel('admin')).toBe(80);
      expect(result.current.getRoleLevel('teacher')).toBe(40);
    });

    it('returns 0 for an unknown role', async () => {
      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.getRoleLevel('unknown_role')).toBe(0);
    });
  });

  describe('permission helpers', () => {
    it('canAdminister returns true for level 80', async () => {
      mockFetchUserMaxRoleLevel.mockResolvedValue(80);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canAdminister()).toBe(true);
    });

    it('canAdminister returns false for level 40', async () => {
      mockFetchUserMaxRoleLevel.mockResolvedValue(40);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canAdminister()).toBe(false);
    });

    it('canVerifyGrades returns true for level 60', async () => {
      mockFetchUserMaxRoleLevel.mockResolvedValue(60);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canVerifyGrades()).toBe(true);
    });

    it('canReleaseGrades returns true for level 70+', async () => {
      mockFetchUserMaxRoleLevel.mockResolvedValue(70);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canReleaseGrades()).toBe(true);
    });

    it('canReleaseGrades returns false for level 60', async () => {
      mockFetchUserMaxRoleLevel.mockResolvedValue(60);

      const { result } = renderHook(() => useRoleHierarchy(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.canReleaseGrades()).toBe(false);
    });
  });
});
