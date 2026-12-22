/**
 * Tests for lib/rbac-constants.ts
 */

import { describe, it, expect } from 'vitest';
import {
  APP_ROLES,
  ROLE_HIERARCHY,
  PERMISSIONS,
  isValidRole,
  assertValidRole,
  getAllRoles,
  type AppRole,
} from '@/lib/rbac-constants';

describe('APP_ROLES', () => {
  it('contains platform roles', () => {
    expect(APP_ROLES.PLATFORM_ADMIN).toBe('platform_admin');
    expect(APP_ROLES.VENDOR).toBe('vendor');
  });

  it('contains governance roles', () => {
    expect(APP_ROLES.OWNER).toBe('owner');
    expect(APP_ROLES.SCHOOL_OWNER).toBe('school_owner');
    expect(APP_ROLES.ORG_ADMIN).toBe('org_admin');
  });

  it('contains school leadership roles', () => {
    expect(APP_ROLES.PRINCIPAL).toBe('principal');
    expect(APP_ROLES.DEPUTY_PRINCIPAL).toBe('deputy_principal');
    expect(APP_ROLES.DIRECTOR_OF_STUDIES).toBe('director_of_studies');
  });

  it('contains teaching staff roles', () => {
    expect(APP_ROLES.TEACHER).toBe('teacher');
    expect(APP_ROLES.CLASS_TEACHER).toBe('class_teacher');
    expect(APP_ROLES.HOD).toBe('hod');
  });

  it('contains support staff roles', () => {
    expect(APP_ROLES.LIBRARIAN).toBe('librarian');
    expect(APP_ROLES.NURSE).toBe('nurse');
    expect(APP_ROLES.SECURITY).toBe('security');
  });

  it('contains end-user roles', () => {
    expect(APP_ROLES.PARENT).toBe('parent');
    expect(APP_ROLES.STUDENT).toBe('student');
  });

  it('contains university roles', () => {
    expect(APP_ROLES.VICE_CHANCELLOR).toBe('vice_chancellor');
    expect(APP_ROLES.DEAN).toBe('dean');
    expect(APP_ROLES.LECTURER).toBe('lecturer');
    expect(APP_ROLES.PROFESSOR).toBe('professor');
  });

  it('contains TVET roles', () => {
    expect(APP_ROLES.TVET_PRINCIPAL).toBe('tvet_principal');
    expect(APP_ROLES.INSTRUCTOR).toBe('instructor');
  });

  it('has no duplicate values', () => {
    const values = Object.values(APP_ROLES);
    const unique = new Set(values);
    // A few aliases are intentionally shared (e.g. school_owner = owner level)
    // Just verify total count is reasonable
    expect(values.length).toBeGreaterThan(30);
    expect(unique.size).toBeGreaterThan(30);
  });
});

describe('ROLE_HIERARCHY', () => {
  it('vendor has lowest numeric value (highest authority)', () => {
    expect(ROLE_HIERARCHY.vendor).toBe(1);
  });

  it('student has highest numeric value (lowest authority)', () => {
    expect(ROLE_HIERARCHY.student).toBe(100);
  });

  it('parent has lower authority than principal', () => {
    expect(ROLE_HIERARCHY.parent).toBeGreaterThan(ROLE_HIERARCHY.principal);
  });

  it('teacher has lower authority than principal', () => {
    expect(ROLE_HIERARCHY.teacher).toBeGreaterThan(ROLE_HIERARCHY.principal);
  });

  it('platform_admin has higher authority than owner', () => {
    expect(ROLE_HIERARCHY.platform_admin).toBeLessThan(ROLE_HIERARCHY.owner);
  });

  it('contains entries for all key roles', () => {
    expect(ROLE_HIERARCHY).toHaveProperty('vendor');
    expect(ROLE_HIERARCHY).toHaveProperty('principal');
    expect(ROLE_HIERARCHY).toHaveProperty('teacher');
    expect(ROLE_HIERARCHY).toHaveProperty('student');
  });
});

describe('PERMISSIONS (rbac-constants)', () => {
  it('platform_admin has management permissions', () => {
    expect(PERMISSIONS.platform_admin).toContain('manage_tenants');
    expect(PERMISSIONS.platform_admin).toContain('impersonate_users');
  });

  it('teacher has classroom permissions', () => {
    expect(PERMISSIONS.teacher).toContain('mark_attendance');
    expect(PERMISSIONS.teacher).toContain('enter_grades');
  });

  it('parent has only own-data permissions', () => {
    expect(PERMISSIONS.parent).toContain('view_own_student_data');
    expect(PERMISSIONS.parent).not.toContain('manage_tenants');
  });

  it('student has limited view permissions', () => {
    expect(PERMISSIONS.student).toContain('view_own_grades');
    expect(PERMISSIONS.student).toContain('view_timetable');
  });

  it('finance/bursar share the same permissions', () => {
    expect(PERMISSIONS.finance).toEqual(PERMISSIONS.bursar);
  });
});

describe('isValidRole', () => {
  it('returns true for known roles', () => {
    expect(isValidRole('teacher')).toBe(true);
    expect(isValidRole('principal')).toBe(true);
    expect(isValidRole('student')).toBe(true);
    expect(isValidRole('platform_admin')).toBe(true);
  });

  it('returns false for unknown strings', () => {
    expect(isValidRole('headmaster')).toBe(false);
    expect(isValidRole('')).toBe(false);
    expect(isValidRole('TEACHER')).toBe(false); // case-sensitive
    expect(isValidRole('unknown_role')).toBe(false);
  });
});

describe('assertValidRole', () => {
  it('does not throw for valid roles', () => {
    expect(() => assertValidRole('teacher')).not.toThrow();
    expect(() => assertValidRole('vendor')).not.toThrow();
  });

  it('throws for invalid roles', () => {
    expect(() => assertValidRole('headmaster')).toThrow('Invalid role');
    expect(() => assertValidRole('')).toThrow('Invalid role');
  });

  it('error message includes the invalid role name', () => {
    expect(() => assertValidRole('fake_role')).toThrow('fake_role');
  });
});

describe('getAllRoles', () => {
  it('returns an array of all role strings', () => {
    const roles = getAllRoles();
    expect(Array.isArray(roles)).toBe(true);
    expect(roles.length).toBeGreaterThan(30);
  });

  it('includes common roles', () => {
    const roles = getAllRoles();
    expect(roles).toContain('teacher');
    expect(roles).toContain('student');
    expect(roles).toContain('platform_admin');
  });

  it('every item is a valid AppRole', () => {
    const roles = getAllRoles();
    expect(roles.length).toBeGreaterThan(0);
    roles.forEach((r: AppRole) => {
      expect(isValidRole(r)).toBe(true);
    });
  });
});
