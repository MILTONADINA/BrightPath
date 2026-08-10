/**
 * Tests for auth-utils
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/rbac-constants', () => ({
  ROLE_HIERARCHY: {
    vendor: 1,
    platform_admin: 5,
    owner: 10,
    admin: 15,
    finance: 20,
    teacher: 30,
    hod: 25,
    student: 50,
    parent: 45,
  },
  PERMISSIONS: {
    teacher: ['view_students', 'manage_grades', 'view_attendance'],
    finance: ['manage_fees', 'view_reports'],
    parent: ['view_grades'],
    student: ['view_own_grades'],
    hod: ['manage_department', 'view_students', 'manage_grades'],
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  checkHasRole,
  checkHasAnyRole,
  checkHasPermission,
  getRoleHierarchyLevel,
  normalizeRoles,
} from '@/contexts/auth-utils';

type UserRole = { role: string };

describe('auth-utils', () => {
  // ---------- checkHasRole ----------
  describe('checkHasRole', () => {
    it('returns true when user has the role', () => {
      const roles: UserRole[] = [{ role: 'admin' }, { role: 'teacher' }];
      expect(checkHasRole(roles, 'admin')).toBe(true);
    });

    it('returns false when user does not have the role', () => {
      const roles: UserRole[] = [{ role: 'teacher' }];
      expect(checkHasRole(roles, 'admin')).toBe(false);
    });

    it('returns false for empty roles', () => {
      expect(checkHasRole([], 'admin')).toBe(false);
    });
  });

  // ---------- checkHasAnyRole ----------
  describe('checkHasAnyRole', () => {
    it('returns true when user has one of the roles', () => {
      const roles: UserRole[] = [{ role: 'teacher' }];
      expect(checkHasAnyRole(roles, ['admin', 'teacher'])).toBe(true);
    });

    it('returns false when user has none of the roles', () => {
      const roles: UserRole[] = [{ role: 'student' }];
      expect(checkHasAnyRole(roles, ['admin', 'teacher'])).toBe(false);
    });

    it('returns false for empty roles', () => {
      expect(checkHasAnyRole([], ['admin'])).toBe(false);
    });

    it('returns false for empty role list', () => {
      const roles: UserRole[] = [{ role: 'admin' }];
      expect(checkHasAnyRole(roles, [])).toBe(false);
    });
  });

  // ---------- checkHasPermission ----------
  describe('checkHasPermission', () => {
    it('returns true for admin regardless of permission', () => {
      const roles: UserRole[] = [{ role: 'admin' }];
      expect(checkHasPermission(roles, 'any_permission')).toBe(true);
    });

    it('returns true for platform_admin regardless of permission', () => {
      const roles: UserRole[] = [{ role: 'platform_admin' }];
      expect(checkHasPermission(roles, 'manage_fees')).toBe(true);
    });

    it('returns true for owner regardless of permission', () => {
      const roles: UserRole[] = [{ role: 'owner' }];
      expect(checkHasPermission(roles, 'delete_school')).toBe(true);
    });

    it('returns true when role has the specific permission', () => {
      const roles: UserRole[] = [{ role: 'teacher' }];
      expect(checkHasPermission(roles, 'view_students')).toBe(true);
    });

    it('returns false when role does not have the permission', () => {
      const roles: UserRole[] = [{ role: 'teacher' }];
      expect(checkHasPermission(roles, 'manage_fees')).toBe(false);
    });

    it('checks across multiple roles', () => {
      const roles: UserRole[] = [{ role: 'teacher' }, { role: 'finance' }];
      expect(checkHasPermission(roles, 'manage_fees')).toBe(true);
    });

    it('returns false for empty roles', () => {
      expect(checkHasPermission([], 'view_students')).toBe(false);
    });

    it('returns false for role not in permissions map', () => {
      const roles: UserRole[] = [{ role: 'unknown_role' }];
      expect(checkHasPermission(roles, 'view_students')).toBe(false);
    });
  });

  // ---------- getRoleHierarchyLevel ----------
  describe('getRoleHierarchyLevel', () => {
    it('returns the highest level among roles', () => {
      const roles: UserRole[] = [{ role: 'teacher' }, { role: 'admin' }];
      // teacher=30, admin=15 -> max is 30
      expect(getRoleHierarchyLevel(roles)).toBe(30);
    });

    it('returns single role level', () => {
      const roles: UserRole[] = [{ role: 'owner' }];
      expect(getRoleHierarchyLevel(roles)).toBe(10);
    });

    it('returns 0 for unknown role', () => {
      const roles: UserRole[] = [{ role: 'unknown' }];
      expect(getRoleHierarchyLevel(roles)).toBe(0);
    });

    it('handles mixed known/unknown roles', () => {
      const roles: UserRole[] = [{ role: 'unknown' }, { role: 'platform_admin' }];
      expect(getRoleHierarchyLevel(roles)).toBe(5);
    });
  });

  // ---------- normalizeRoles ----------
  describe('normalizeRoles', () => {
    it('normalizes finance_officer to finance', () => {
      const result = normalizeRoles([{ role: 'finance_officer' }]);
      expect(result).toEqual([{ role: 'finance' }]);
    });

    it('normalizes head_of_department to hod', () => {
      const result = normalizeRoles([{ role: 'head_of_department' }]);
      expect(result).toEqual([{ role: 'hod' }]);
    });

    it('normalizes school_admin to admin', () => {
      const result = normalizeRoles([{ role: 'school_admin' }]);
      expect(result).toEqual([{ role: 'admin' }]);
    });

    it('normalizes school_owner to owner', () => {
      const result = normalizeRoles([{ role: 'school_owner' }]);
      expect(result).toEqual([{ role: 'owner' }]);
    });

    it('normalizes the supported super_admin alias to platform_admin', () => {
      const result = normalizeRoles([{ role: 'super_admin' }]);
      expect(result).toEqual([{ role: 'platform_admin' }]);
    });

    it.each([
      ['accountant', 'finance'],
      ['headmaster', 'principal'],
      ['headmistress', 'principal'],
      ['head_teacher', 'principal'],
    ])('normalizes backend-supported alias %s to %s', (raw, canonical) => {
      expect(normalizeRoles([{ role: raw }])).toEqual([{ role: canonical }]);
    });

    it('normalizes role casing and surrounding whitespace before alias lookup', () => {
      expect(normalizeRoles([{ role: '  HEADMASTER  ' }, { role: ' Teacher ' }])).toEqual([
        { role: 'principal' },
        { role: 'teacher' },
      ]);
    });

    it('keeps standard roles unchanged', () => {
      const result = normalizeRoles([{ role: 'teacher' }]);
      expect(result).toEqual([{ role: 'teacher' }]);
    });

    it('handles multiple roles', () => {
      const result = normalizeRoles([
        { role: 'school_admin' },
        { role: 'teacher' },
        { role: 'finance_officer' },
      ]);
      expect(result).toEqual([
        { role: 'admin' },
        { role: 'teacher' },
        { role: 'finance' },
      ]);
    });

    it('skips entries with empty role', () => {
      const result = normalizeRoles([{ role: '' }, { role: 'teacher' }]);
      expect(result).toEqual([{ role: 'teacher' }]);
    });

    it('handles entries without role property', () => {
      const result = normalizeRoles([{} as { role?: string }, { role: 'admin' }]);
      expect(result).toEqual([{ role: 'admin' }]);
    });

    it('returns empty array for empty input', () => {
      expect(normalizeRoles([])).toEqual([]);
    });
  });
});
