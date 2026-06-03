/**
 * Tests for usePermissions hooks
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

// Mock AuthContext
const mockAuthReturn = {
  profile: { tenant_id: 'tenant-1' },
  roles: [{ role: 'principal' }, { role: 'class_teacher' }],
  isLoading: false,
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuthReturn,
}));

// We need the real rbac modules to work
// (they are pure functions, no external deps beyond permissions)

import {
  usePermissions,
  useHasPermission,
  useHasRole,
  useCanAccess,
} from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/rbac/permissions';

describe('usePermissions', () => {
  describe('usePermissions hook', () => {
    it('returns roles from auth context', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.roles).toContain('principal');
      expect(result.current.roles).toContain('class_teacher');
    });

    it('returns combined permissions from all roles', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.permissions.length).toBeGreaterThan(0);
    });

    it('hasPermission returns true for granted permission', () => {
      const { result } = renderHook(() => usePermissions());
      // Principal has STUDENTS_MANAGE which implies STUDENTS_VIEW
      expect(result.current.hasPermission(PERMISSIONS.STUDENTS_VIEW)).toBe(true);
    });

    it('hasPermission returns false for non-granted permission', () => {
      const { result } = renderHook(() => usePermissions());
      // Principal should not have SYSTEM_MANAGE
      expect(result.current.hasPermission(PERMISSIONS.SYSTEM_MANAGE)).toBe(false);
    });

    it('hasAll returns true when user has all permissions', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.hasAll([PERMISSIONS.STUDENTS_VIEW])).toBe(true);
    });

    it('hasAll returns false when missing any permission', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.hasAll([PERMISSIONS.STUDENTS_VIEW, PERMISSIONS.SYSTEM_MANAGE])).toBe(false);
    });

    it('hasAny returns true when user has at least one permission', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.hasAny([PERMISSIONS.SYSTEM_MANAGE, PERMISSIONS.STUDENTS_VIEW])).toBe(true);
    });

    it('hasAny returns false when user has none of the permissions', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.hasAny([PERMISSIONS.SYSTEM_MANAGE])).toBe(false);
    });

    it('hasRole returns true for assigned role', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.hasRole('principal')).toBe(true);
    });

    it('hasRole returns false for unassigned role', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.hasRole('student')).toBe(false);
    });

    it('hasAnyRole returns true when user has any of the roles', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.hasAnyRole(['student', 'principal'])).toBe(true);
    });

    it('hasAnyRole returns false when user has none of the roles', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.hasAnyRole(['student', 'parent'])).toBe(false);
    });

    it('isOwnTenant returns true for matching tenant', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.isOwnTenant('tenant-1')).toBe(true);
    });

    it('isOwnTenant returns false for different tenant', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.isOwnTenant('tenant-other')).toBe(false);
    });

    it('isLoading reflects auth context loading state', () => {
      const { result } = renderHook(() => usePermissions());
      expect(result.current.isLoading).toBe(false);
    });
  });

  describe('usePermissions with no roles', () => {
    it('returns empty permissions when roles are empty', () => {
      const originalRoles = mockAuthReturn.roles;
      mockAuthReturn.roles = [];

      const { result } = renderHook(() => usePermissions());
      expect(result.current.permissions).toEqual([]);
      expect(result.current.roles).toEqual([]);
      expect(result.current.hasPermission(PERMISSIONS.STUDENTS_VIEW)).toBe(false);
      expect(result.current.hasAll([PERMISSIONS.STUDENTS_VIEW])).toBe(false);
      expect(result.current.hasAny([PERMISSIONS.STUDENTS_VIEW])).toBe(false);

      mockAuthReturn.roles = originalRoles;
    });
  });

  describe('useHasPermission', () => {
    it('returns true for granted permission', () => {
      const { result } = renderHook(() => useHasPermission(PERMISSIONS.STUDENTS_VIEW));
      expect(result.current).toBe(true);
    });

    it('returns false for non-granted permission', () => {
      const { result } = renderHook(() => useHasPermission(PERMISSIONS.SYSTEM_MANAGE));
      expect(result.current).toBe(false);
    });
  });

  describe('useHasRole', () => {
    it('returns true for assigned role', () => {
      const { result } = renderHook(() => useHasRole('principal'));
      expect(result.current).toBe(true);
    });

    it('returns false for unassigned role', () => {
      const { result } = renderHook(() => useHasRole('student'));
      expect(result.current).toBe(false);
    });
  });

  describe('useCanAccess', () => {
    it('returns true when user has permission and matching tenant', () => {
      const { result } = renderHook(() => useCanAccess(PERMISSIONS.STUDENTS_VIEW, 'tenant-1'));
      expect(result.current).toBe(true);
    });

    it('returns false when user lacks permission', () => {
      const { result } = renderHook(() => useCanAccess(PERMISSIONS.SYSTEM_MANAGE, 'tenant-1'));
      expect(result.current).toBe(false);
    });

    it('returns false when tenant does not match', () => {
      const { result } = renderHook(() => useCanAccess(PERMISSIONS.STUDENTS_VIEW, 'wrong-tenant'));
      expect(result.current).toBe(false);
    });

    it('returns true without tenantId check when not provided', () => {
      const { result } = renderHook(() => useCanAccess(PERMISSIONS.STUDENTS_VIEW));
      expect(result.current).toBe(true);
    });
  });
});
