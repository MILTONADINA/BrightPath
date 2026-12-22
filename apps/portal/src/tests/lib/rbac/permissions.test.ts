/**
 * Tests for lib/rbac/permissions.ts
 */

import { describe, it, expect } from 'vitest';
import {
  PERMISSIONS,
  PERMISSION_CATEGORIES,
  PERMISSION_TO_CATEGORY,
  permissionImplies,
  hasAllPermissions,
  hasAnyPermission,
  type Permission,
} from '@/lib/rbac/permissions';

describe('PERMISSIONS constants', () => {
  it('uses dot-notation format resource.action', () => {
    expect(Object.values(PERMISSIONS).length).toBeGreaterThan(0);
    Object.values(PERMISSIONS).forEach((p) => {
      expect(p).toMatch(/^[a-z_]+\.[a-z_]+$/);
    });
  });

  it('contains student CRUD permissions', () => {
    expect(PERMISSIONS.STUDENTS_VIEW).toBe('students.view');
    expect(PERMISSIONS.STUDENTS_CREATE).toBe('students.create');
    expect(PERMISSIONS.STUDENTS_UPDATE).toBe('students.update');
    expect(PERMISSIONS.STUDENTS_DELETE).toBe('students.delete');
    expect(PERMISSIONS.STUDENTS_MANAGE).toBe('students.manage');
  });

  it('contains financial permissions', () => {
    expect(PERMISSIONS.FEES_VIEW).toBe('fees.view');
    expect(PERMISSIONS.PAYMENTS_CREATE).toBe('payments.create');
  });

  it('contains system permissions', () => {
    expect(PERMISSIONS.AUDIT_VIEW).toBe('audit.view');
    expect(PERMISSIONS.SYSTEM_MANAGE).toBe('system.manage');
  });
});

describe('PERMISSION_CATEGORIES', () => {
  it('defines the expected category keys', () => {
    expect(PERMISSION_CATEGORIES).toHaveProperty('ACADEMIC');
    expect(PERMISSION_CATEGORIES).toHaveProperty('FINANCIAL');
    expect(PERMISSION_CATEGORIES).toHaveProperty('ADMINISTRATION');
    expect(PERMISSION_CATEGORIES).toHaveProperty('COMMUNICATION');
    expect(PERMISSION_CATEGORIES).toHaveProperty('TERTIARY');
    expect(PERMISSION_CATEGORIES).toHaveProperty('SYSTEM');
  });
});

describe('PERMISSION_TO_CATEGORY', () => {
  it('maps all permissions to a valid category', () => {
    const validCategories = Object.keys(PERMISSION_CATEGORIES);
    expect(Object.keys(PERMISSION_TO_CATEGORY).length).toBe(Object.values(PERMISSIONS).length);
    for (const [_perm, category] of Object.entries(PERMISSION_TO_CATEGORY)) {
      expect(validCategories).toContain(category);
    }
  });

  it('maps student permissions to ACADEMIC', () => {
    expect(PERMISSION_TO_CATEGORY['students.view']).toBe('ACADEMIC');
    expect(PERMISSION_TO_CATEGORY['grades.manage']).toBe('ACADEMIC');
  });

  it('maps fee permissions to FINANCIAL', () => {
    expect(PERMISSION_TO_CATEGORY['fees.view']).toBe('FINANCIAL');
    expect(PERMISSION_TO_CATEGORY['payments.create']).toBe('FINANCIAL');
  });

  it('maps every PERMISSIONS value', () => {
    const permValues = Object.values(PERMISSIONS) as Permission[];
    expect(permValues.length).toBeGreaterThan(0);
    permValues.forEach((p) => {
      expect(PERMISSION_TO_CATEGORY).toHaveProperty(p);
    });
  });
});

describe('permissionImplies', () => {
  it('exact same permission implies itself', () => {
    expect(permissionImplies('students.view', 'students.view')).toBe(true);
  });

  it('"manage" implies all actions on the same resource', () => {
    expect(permissionImplies('students.manage', 'students.view')).toBe(true);
    expect(permissionImplies('students.manage', 'students.create')).toBe(true);
    expect(permissionImplies('students.manage', 'students.delete')).toBe(true);
  });

  it('"view" does not imply "create"', () => {
    expect(permissionImplies('students.view', 'students.create')).toBe(false);
  });

  it('"create" does not imply "delete"', () => {
    expect(permissionImplies('students.create', 'students.delete')).toBe(false);
  });

  it('different resource permissions do not imply each other', () => {
    expect(permissionImplies('students.manage', 'grades.view')).toBe(false);
    expect(permissionImplies('fees.manage', 'students.manage')).toBe(false);
  });
});

describe('hasAllPermissions', () => {
  it('returns true when user has all required permissions', () => {
    const user: Permission[] = ['students.view', 'grades.view'];
    expect(hasAllPermissions(user, ['students.view', 'grades.view'])).toBe(true);
  });

  it('returns false when missing one required permission', () => {
    const user: Permission[] = ['students.view'];
    expect(hasAllPermissions(user, ['students.view', 'grades.view'])).toBe(false);
  });

  it('returns true for empty required list', () => {
    expect(hasAllPermissions([], [])).toBe(true);
  });

  it('honours manage implication for required permissions', () => {
    const user: Permission[] = ['students.manage'];
    expect(hasAllPermissions(user, ['students.view', 'students.create'])).toBe(true);
  });

  it('returns false when user has no permissions', () => {
    expect(hasAllPermissions([], ['students.view'])).toBe(false);
  });
});

describe('hasAnyPermission', () => {
  it('returns true when user has at least one required permission', () => {
    const user: Permission[] = ['students.view'];
    expect(hasAnyPermission(user, ['students.view', 'grades.view'])).toBe(true);
  });

  it('returns false when user has none of the required permissions', () => {
    const user: Permission[] = ['fees.view'];
    expect(hasAnyPermission(user, ['students.create', 'grades.create'])).toBe(false);
  });

  it('returns false for empty required list', () => {
    expect(hasAnyPermission(['students.view'], [])).toBe(false);
  });

  it('honours manage implication', () => {
    const user: Permission[] = ['grades.manage'];
    expect(hasAnyPermission(user, ['grades.delete'])).toBe(true);
  });
});
