/**
 * Tests for RBAC role definitions and utility functions
 */

import { describe, it, expect } from 'vitest';
import {
  ROLES,
  ROLE_DEFINITIONS,
  getRoleDefinition,
  getRolePermissions,
  canAssignRole,
  getAssignableRoles,
  getCombinedPermissions,
  type Role,
} from '@/lib/rbac/roles';
import { PERMISSIONS } from '@/lib/rbac/permissions';
import { ROLE_HIERARCHY } from '@brightpath/shared/roles';
import * as roleApi from '@/lib/rbac/roles';

describe('RBAC Roles', () => {
  it('does not expose rank-based role-management capabilities', () => {
    expect('canManageRole' in roleApi).toBe(false);
    expect('getManageableRoles' in roleApi).toBe(false);
  });
  describe('ROLES constant', () => {
    it('has platform-level roles', () => {
      expect(ROLES.VENDOR).toBe('vendor');
      expect(ROLES.PLATFORM_ADMIN).toBe('platform_admin');
    });

    it('has school governance roles', () => {
      expect(ROLES.OWNER).toBe('owner');
      expect(ROLES.SCHOOL_OWNER).toBe('school_owner');
      expect(ROLES.ORG_ADMIN).toBe('org_admin');
    });

    it('has school leadership roles', () => {
      expect(ROLES.PRINCIPAL).toBe('principal');
      expect(ROLES.DEPUTY_PRINCIPAL).toBe('deputy_principal');
      expect(ROLES.DIRECTOR_OF_STUDIES).toBe('director_of_studies');
    });

    it('has teaching staff roles', () => {
      expect(ROLES.TEACHER).toBe('teacher');
      expect(ROLES.CLASS_TEACHER).toBe('class_teacher');
      expect(ROLES.HOD).toBe('hod');
    });

    it('has university roles', () => {
      expect(ROLES.VICE_CHANCELLOR).toBe('vice_chancellor');
      expect(ROLES.DEAN).toBe('dean');
      expect(ROLES.LECTURER).toBe('lecturer');
      expect(ROLES.PROFESSOR).toBe('professor');
    });

    it('has TVET roles', () => {
      expect(ROLES.TVET_PRINCIPAL).toBe('tvet_principal');
      expect(ROLES.INSTRUCTOR).toBe('instructor');
      expect(ROLES.WORKSHOP_SUPERVISOR).toBe('workshop_supervisor');
    });

    it('has support staff roles', () => {
      expect(ROLES.NURSE).toBe('nurse');
      expect(ROLES.LIBRARIAN).toBe('librarian');
      expect(ROLES.SECURITY).toBe('security');
      expect(ROLES.DRIVER).toBe('driver');
    });

    it('has user roles', () => {
      expect(ROLES.PARENT).toBe('parent');
      expect(ROLES.STUDENT).toBe('student');
    });
  });

  describe('ROLE_DEFINITIONS', () => {
    it('has a definition for every role', () => {
      const allRoleValues = Object.values(ROLES);
      expect(allRoleValues.length).toBeGreaterThan(0);
      expect(Object.keys(ROLE_DEFINITIONS).sort()).toEqual([...allRoleValues].sort());
      for (const role of allRoleValues) {
        expect(ROLE_DEFINITIONS[role]).toBeDefined();
        expect(ROLE_DEFINITIONS[role].name).toBe(role);
      }
    });

    it('all definitions have required fields', () => {
      expect(Object.values(ROLE_DEFINITIONS).length).toBe(Object.values(ROLES).length);
      for (const def of Object.values(ROLE_DEFINITIONS)) {
        expect(def).toHaveProperty('name');
        expect(def).toHaveProperty('displayName');
        expect(def).toHaveProperty('description');
        expect(def).toHaveProperty('level');
        expect(def).toHaveProperty('type');
        expect(def).toHaveProperty('permissions');
        expect(typeof def.level).toBe('number');
        expect(Array.isArray(def.permissions)).toBe(true);
      }
    });

    it('mirrors the canonical shared rank metadata for every declared role', () => {
      expect(Object.values(ROLES).length).toBeGreaterThan(0);
      for (const role of Object.values(ROLES)) {
        expect(ROLE_DEFINITIONS[role].level).toBe(ROLE_HIERARCHY[role]);
      }
    });

    it('student has lowest authority (high level number)', () => {
      const studentLevel = ROLE_DEFINITIONS[ROLES.STUDENT].level;
      const adminLevel = ROLE_DEFINITIONS[ROLES.PLATFORM_ADMIN].level;
      expect(studentLevel).toBeGreaterThan(adminLevel);
    });

    it('platform_admin has SYSTEM_MANAGE permission', () => {
      expect(ROLE_DEFINITIONS[ROLES.PLATFORM_ADMIN].permissions).toContain(PERMISSIONS.SYSTEM_MANAGE);
    });

    it('owner has comprehensive permissions', () => {
      const ownerPerms = ROLE_DEFINITIONS[ROLES.OWNER].permissions;
      expect(ownerPerms).toContain(PERMISSIONS.STUDENTS_MANAGE);
      expect(ownerPerms).toContain(PERMISSIONS.STAFF_MANAGE);
      expect(ownerPerms).toContain(PERMISSIONS.FEES_MANAGE);
    });

    it('teacher role has limited permissions', () => {
      const teacherPerms = ROLE_DEFINITIONS[ROLES.TEACHER].permissions;
      expect(teacherPerms).toContain(PERMISSIONS.GRADES_CREATE);
      expect(teacherPerms).toContain(PERMISSIONS.ATTENDANCE_CREATE);
      // Teacher should not manage fees
      expect(teacherPerms).not.toContain(PERMISSIONS.FEES_MANAGE);
    });
  });

  describe('getRoleDefinition', () => {
    it('returns definition for valid role', () => {
      const def = getRoleDefinition(ROLES.PRINCIPAL);
      expect(def).toBeDefined();
      expect(def!.name).toBe('principal');
      expect(def!.displayName).toContain('Principal');
    });

    it('returns undefined for invalid role', () => {
      const def = getRoleDefinition('nonexistent' as Role);
      expect(def).toBeUndefined();
    });
  });

  describe('getRolePermissions', () => {
    it('returns permissions for valid role', () => {
      const perms = getRolePermissions(ROLES.BURSAR);
      expect(perms.length).toBeGreaterThan(0);
      expect(perms).toContain(PERMISSIONS.FEES_MANAGE);
    });

    it('returns empty array for invalid role', () => {
      const perms = getRolePermissions('nonexistent' as Role);
      expect(perms).toEqual([]);
    });
  });

  describe('canAssignRole', () => {
    it('uses assignableBy list when defined', () => {
      // Principal is assignable by SCHOOL_OWNER and PLATFORM_ADMIN
      expect(canAssignRole(ROLES.SCHOOL_OWNER, ROLES.PRINCIPAL)).toBe(true);
      expect(canAssignRole(ROLES.PLATFORM_ADMIN, ROLES.PRINCIPAL)).toBe(true);
      // Teacher should not be able to assign principal
      expect(canAssignRole(ROLES.TEACHER, ROLES.PRINCIPAL)).toBe(false);
    });

    it('returns false for invalid target role', () => {
      expect(canAssignRole(ROLES.PRINCIPAL, 'invalid' as Role)).toBe(false);
    });

    it('owner can be assigned by platform_admin', () => {
      expect(canAssignRole(ROLES.PLATFORM_ADMIN, ROLES.OWNER)).toBe(true);
    });
  });

  describe('getAssignableRoles', () => {
    it('platform_admin can assign many roles', () => {
      const assignable = getAssignableRoles(ROLES.PLATFORM_ADMIN);
      expect(assignable.length).toBeGreaterThan(0);
      expect(assignable).toContain(ROLES.OWNER);
    });

    it('student can assign no roles', () => {
      const assignable = getAssignableRoles(ROLES.STUDENT);
      expect(assignable.length).toBe(0);
    });
  });

  describe('getCombinedPermissions', () => {
    it('returns union of permissions from multiple roles', () => {
      const combined = getCombinedPermissions([ROLES.TEACHER, ROLES.CLASS_TEACHER]);
      expect(combined.length).toBeGreaterThan(0);
      // Both should contribute their permissions
      const teacherPerms = getRolePermissions(ROLES.TEACHER);
      const classTeacherPerms = getRolePermissions(ROLES.CLASS_TEACHER);
      for (const p of teacherPerms) {
        expect(combined).toContain(p);
      }
      for (const p of classTeacherPerms) {
        expect(combined).toContain(p);
      }
    });

    it('deduplicates permissions', () => {
      const combined = getCombinedPermissions([ROLES.OWNER, ROLES.SCHOOL_OWNER]);
      const uniqueCount = new Set(combined).size;
      expect(combined.length).toBe(uniqueCount);
    });

    it('returns empty array for empty roles', () => {
      expect(getCombinedPermissions([])).toEqual([]);
    });

    it('returns empty array for invalid roles', () => {
      expect(getCombinedPermissions(['invalid' as Role])).toEqual([]);
    });
  });
});
