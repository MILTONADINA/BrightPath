/**
 * Tests for permissions utility module
 */

import { describe, it, expect, expectTypeOf } from 'vitest';
import {
  hasPermission,
  hasAnyPermission,
  getRolePermissions,
  getCombinedPermissions,
  APP_ROLES,
  ROLE_HIERARCHY,
  PERMISSIONS,
  isValidRole,
  assertValidRole,
  getAllRoles,
  type Permission,
  type AppRole,
} from '@/lib/permissions';

describe('APP_ROLES re-export', () => {
  it('includes PLATFORM_ADMIN', () => {
    expect(APP_ROLES.PLATFORM_ADMIN).toBe('platform_admin');
  });

  it('includes TEACHER', () => {
    expect(APP_ROLES.TEACHER).toBe('teacher');
  });

  it('includes PARENT and STUDENT', () => {
    expect(APP_ROLES.PARENT).toBe('parent');
    expect(APP_ROLES.STUDENT).toBe('student');
  });

  it('includes BURSAR', () => {
    expect(APP_ROLES.BURSAR).toBe('bursar');
  });
});

describe('ROLE_HIERARCHY re-export', () => {
  it('exports role hierarchy', () => {
    expect(ROLE_HIERARCHY).toBeDefined();
    expect(typeof ROLE_HIERARCHY).toBe('object');
  });
});

it('does not export a client-side permission matrix beside the server check', async () => {
  const permissionModule = await import('@/lib/authorization/checkPermissions');
  expect('checkRolePermission' in permissionModule).toBe(false);
});

describe('PERMISSIONS re-export', () => {
  it('exports PERMISSIONS map', () => {
    expect(PERMISSIONS).toBeDefined();
    expect(typeof PERMISSIONS).toBe('object');
  });
});

describe('isValidRole', () => {
  it('returns true for valid roles', () => {
    expect(isValidRole('teacher')).toBe(true);
    expect(isValidRole('principal')).toBe(true);
    expect(isValidRole('platform_admin')).toBe(true);
    expect(isValidRole('parent')).toBe(true);
  });

  it('returns false for invalid roles', () => {
    expect(isValidRole('super_admin')).toBe(false);
    expect(isValidRole('')).toBe(false);
    expect(isValidRole('TEACHER')).toBe(false);
    expect(isValidRole('random_role')).toBe(false);
  });
});

describe('assertValidRole', () => {
  it('does not throw for valid roles', () => {
    expect(() => assertValidRole('teacher')).not.toThrow();
    expect(() => assertValidRole('principal')).not.toThrow();
    expect(() => assertValidRole('bursar')).not.toThrow();
  });

  it('throws for invalid roles', () => {
    expect(() => assertValidRole('invalid_role')).toThrow(/Invalid role/);
    expect(() => assertValidRole('')).toThrow();
    expect(() => assertValidRole('ADMIN')).toThrow();
  });
});

describe('getAllRoles', () => {
  it('returns an array', () => {
    const roles = getAllRoles();
    expect(Array.isArray(roles)).toBe(true);
  });

  it('contains known roles', () => {
    const roles = getAllRoles();
    expect(roles).toContain('teacher');
    expect(roles).toContain('principal');
    expect(roles).toContain('platform_admin');
    expect(roles).toContain('student');
  });

  it('does not contain invalid values', () => {
    const roles = getAllRoles();
    expect(roles).not.toContain('');
    expect(roles).not.toContain('TEACHER');
  });
});

describe('hasPermission', () => {
  it('returns false for an unknown role', () => {
    expect(hasPermission('unknown_role', 'view_students')).toBe(false);
  });

  it('returns false for an empty role', () => {
    expect(hasPermission('', 'view_students')).toBe(false);
  });

  it('platform_admin has manage_tenants permission', () => {
    // platform_admin should have broad permissions
    const perms = getRolePermissions('platform_admin');
    expect(perms.length).toBeGreaterThan(0);
    const firstPerm = perms[0] as Permission;
    expect(hasPermission('platform_admin', firstPerm)).toBe(true);
    expect(perms).toContain('manage_tenants');
    expect(hasPermission('platform_admin', 'manage_tenants')).toBe(true);
  });

  it('student does not have manage_students permission', () => {
    expect(hasPermission('student', 'manage_students')).toBe(false);
  });

  it('teacher does not have manage_fees permission', () => {
    expect(hasPermission('teacher', 'manage_fees')).toBe(false);
  });
});

describe('hasAnyPermission', () => {
  it('returns true if any role has the permission', () => {
    // Get a permission from principal
    const principalPerms = getRolePermissions('principal');
    expect(principalPerms.length).toBeGreaterThan(0);
    const perm = principalPerms[0] as Permission;
    expect(hasAnyPermission(['student', 'principal'], perm)).toBe(true);
  });

  it('returns false if no role has the permission', () => {
    expect(hasAnyPermission(['student', 'parent'], 'manage_tenants')).toBe(false);
  });

  it('returns false for an empty roles array', () => {
    expect(hasAnyPermission([], 'view_students')).toBe(false);
  });

  it('handles a single-role array', () => {
    const perms = getRolePermissions('teacher');
    expect(perms.length).toBeGreaterThan(0);
    const perm = perms[0] as Permission;
    expect(hasAnyPermission(['teacher'], perm)).toBe(true);
  });
});

describe('getRolePermissions', () => {
  it('returns an array', () => {
    const perms = getRolePermissions('teacher');
    expect(Array.isArray(perms)).toBe(true);
  });

  it('returns empty array for unknown role', () => {
    expect(getRolePermissions('unknown_role')).toEqual([]);
  });

  it('returns non-empty permissions for principal', () => {
    const perms = getRolePermissions('principal');
    expect(perms.length).toBeGreaterThan(0);
  });

  it('student permissions do not include manage_students', () => {
    const perms = getRolePermissions('student');
    expect(perms).not.toContain('manage_students');
  });
});

describe('getCombinedPermissions', () => {
  it('returns combined unique permissions for multiple roles', () => {
    const perms = getCombinedPermissions(['teacher', 'principal']);
    expect(Array.isArray(perms)).toBe(true);
    expect(perms.length).toBeGreaterThan(0);
  });

  it('deduplicates permissions shared between roles', () => {
    const combined = getCombinedPermissions(['teacher', 'teacher']);
    // Should not have duplicates
    const unique = [...new Set(combined)];
    expect(combined.length).toBe(unique.length);
  });

  it('returns empty array for empty roles array', () => {
    expect(getCombinedPermissions([])).toEqual([]);
  });

  it('returns same permissions as single role for single-element array', () => {
    const singleRole = getRolePermissions('teacher');
    const combined = getCombinedPermissions(['teacher']);
    expect(combined.sort()).toEqual(singleRole.sort());
  });

  it('handles unknown roles gracefully', () => {
    const combined = getCombinedPermissions(['unknown_role', 'teacher']);
    const teacherPerms = getRolePermissions('teacher');
    expect(combined.sort()).toEqual(teacherPerms.sort());
  });
});

describe('Permission type', () => {
  it('view_students is a valid Permission', () => {
    expectTypeOf('view_students' as const).toMatchTypeOf<Permission>();
  });

  it('manage_fees is a valid Permission', () => {
    expectTypeOf('manage_fees' as const).toMatchTypeOf<Permission>();
  });
});

describe('AppRole type', () => {
  it('teacher is a valid AppRole', () => {
    expectTypeOf('teacher' as const).toMatchTypeOf<AppRole>();
  });

  it('platform_admin is a valid AppRole', () => {
    expectTypeOf('platform_admin' as const).toMatchTypeOf<AppRole>();
  });
});
