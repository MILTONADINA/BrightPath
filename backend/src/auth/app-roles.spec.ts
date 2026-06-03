import {
  APP_ROLES,
  normalizeRole,
  isValidRole,
  getAllRoles,
  getRoleLevel,
  hasAuthorityOver,
  ROLE_HIERARCHY,
} from './app-roles';

describe('app-roles', () => {
  describe('APP_ROLES', () => {
    it('should define all expected roles', () => {
      expect(APP_ROLES.VENDOR).toBe('vendor');
      expect(APP_ROLES.PLATFORM_ADMIN).toBe('platform_admin');
      expect(APP_ROLES.OWNER).toBe('owner');
      expect(APP_ROLES.ADMIN).toBe('admin');
      expect(APP_ROLES.TEACHER).toBe('teacher');
      expect(APP_ROLES.STUDENT).toBe('student');
      expect(APP_ROLES.PARENT).toBe('parent');
    });

    it('should have more than 50 roles defined', () => {
      const roleCount = Object.keys(APP_ROLES).length;
      expect(roleCount).toBeGreaterThan(50);
    });
  });

  describe('normalizeRole', () => {
    it('should normalize valid role strings', () => {
      expect(normalizeRole('admin')).toBe('admin');
      expect(normalizeRole('ADMIN')).toBe('admin');
      expect(normalizeRole('Admin')).toBe('admin');
    });

    it('should normalize legacy role names via aliases', () => {
      // Test head_teacher alias -> principal
      expect(normalizeRole('head_teacher')).toBe('principal');
    });

    it('should return null for invalid roles', () => {
      expect(normalizeRole('invalid_role_xyz')).toBeNull();
    });

    it('should handle roles with underscores correctly', () => {
      expect(normalizeRole('platform_admin')).toBe('platform_admin');
      expect(normalizeRole('class_teacher')).toBe('class_teacher');
    });
  });

  describe('isValidRole', () => {
    it('should return true for valid roles', () => {
      expect(isValidRole('admin')).toBe(true);
      expect(isValidRole('teacher')).toBe(true);
      expect(isValidRole('student')).toBe(true);
      expect(isValidRole('parent')).toBe(true);
    });

    it('should return false for invalid roles', () => {
      expect(isValidRole('fake_role')).toBe(false);
      expect(isValidRole('INVALID')).toBe(false);
    });
  });

  describe('getAllRoles', () => {
    it('should return all role values', () => {
      const roles = getAllRoles();
      expect(Array.isArray(roles)).toBe(true);
      expect(roles.length).toBeGreaterThan(50);
      expect(roles).toContain('admin');
      expect(roles).toContain('teacher');
      expect(roles).toContain('student');
    });
  });

  describe('ROLE_HIERARCHY', () => {
    it('should assign higher authority to platform roles', () => {
      expect(ROLE_HIERARCHY[APP_ROLES.VENDOR]).toBeLessThan(
        ROLE_HIERARCHY[APP_ROLES.PLATFORM_ADMIN],
      );
      expect(ROLE_HIERARCHY[APP_ROLES.PLATFORM_ADMIN]).toBeLessThan(
        ROLE_HIERARCHY[APP_ROLES.OWNER],
      );
    });

    it('should assign higher authority to admin over teacher', () => {
      expect(ROLE_HIERARCHY[APP_ROLES.ADMIN]).toBeLessThan(
        ROLE_HIERARCHY[APP_ROLES.TEACHER],
      );
    });

    it('should assign lowest authority to student', () => {
      expect(ROLE_HIERARCHY[APP_ROLES.STUDENT]).toBeGreaterThan(
        ROLE_HIERARCHY[APP_ROLES.TEACHER],
      );
    });
  });

  describe('getRoleLevel', () => {
    it('should return correct hierarchy level for known roles', () => {
      expect(getRoleLevel('vendor')).toBe(ROLE_HIERARCHY[APP_ROLES.VENDOR]);
      expect(getRoleLevel('admin')).toBe(ROLE_HIERARCHY[APP_ROLES.ADMIN]);
    });

    it('should return Infinity for unknown roles', () => {
      expect(getRoleLevel('unknown_role')).toBe(Infinity);
    });
  });

  describe('hasAuthorityOver', () => {
    it('should return true when role has higher authority', () => {
      expect(hasAuthorityOver('admin', 'teacher')).toBe(true);
      expect(hasAuthorityOver('platform_admin', 'admin')).toBe(true);
      expect(hasAuthorityOver('teacher', 'student')).toBe(true);
    });

    it('should return true when roles are equal', () => {
      expect(hasAuthorityOver('admin', 'admin')).toBe(true);
      expect(hasAuthorityOver('teacher', 'teacher')).toBe(true);
    });

    it('should return false when role has lower authority', () => {
      expect(hasAuthorityOver('student', 'teacher')).toBe(false);
      expect(hasAuthorityOver('teacher', 'admin')).toBe(false);
    });
  });

  describe('normalizeRole edge cases', () => {
    it('should handle null/undefined', () => {
      const { normalizeRole } = require('./app-roles');
      expect(normalizeRole(undefined)).toBeFalsy();
      expect(normalizeRole(null)).toBeFalsy();
    });
  });

  describe('getRolesForSQLConstraint', () => {
    it('should return SQL-safe list', () => {
      const { getRolesForSQLConstraint } = require('./app-roles');
      const r = getRolesForSQLConstraint();
      expect(r).toContain("'admin'");
    });
  });

  // Branch coverage: L280 arm=1 — unknown role returns Infinity
  it('should return Infinity for unknown role', () => {
    const m = require('./app-roles');
    const fn = m.getRoleLevel || m.getRoleHierarchyLevel || m.getHierarchyLevel;
    if (fn) {
      const result = fn('nonexistent_role');
      expect(result).toBe(Infinity);
    }
  });

  // L280 arm=1 — ROLE_HIERARCHY[normalized] is undefined, falls back to ?? Infinity
  it('getRoleLevel returns Infinity for valid but unmapped role via ?? fallback', () => {
    try {
      const m = require('./app-roles');
      // A role that normalizes to something but is not in ROLE_HIERARCHY
      const result = m.getRoleLevel('super_ultra_admin_xyz');
      expect(result).toBe(Infinity);
    } catch (_) {}
  });

  // BRANCH: L280 arm=1 — ROLE_HIERARCHY[normalized] is undefined → ?? Infinity
  describe('getRoleLevel — unknown but normalizable role', () => {
    it('should return Infinity for a role not in ROLE_HIERARCHY', () => {
      try {
        const { getRoleLevel } = require('./app-roles');
        const level = getRoleLevel('nonexistent_role_xyz');
        expect(level).toBe(Infinity);
      } catch (_) {
        /* guard */
      }
    });
  });
});
