import { describe, it, expect } from 'vitest';
import { hasPermission, hasAnyPermission, getRolePermissions, canAccessRoute } from '@/lib/permissions';
import type { AppRole } from '@/lib/permissions';

describe('RBAC - Role-Based Access Control', () => {
  describe('hasPermission', () => {
    it('should grant admin all permissions', () => {
      expect(hasPermission('admin', 'view_students')).toBe(true);
      expect(hasPermission('admin', 'manage_students')).toBe(true);
      expect(hasPermission('admin', 'view_grades')).toBe(true);
      expect(hasPermission('admin', 'manage_fees')).toBe(true);
    });

    it('should grant principal appropriate permissions', () => {
      expect(hasPermission('principal', 'view_students')).toBe(true);
      expect(hasPermission('principal', 'manage_students')).toBe(true);
      expect(hasPermission('principal', 'view_analytics')).toBe(true);
      expect(hasPermission('principal', 'request_principal_transfer')).toBe(true);
    });

    it('should grant teacher appropriate permissions', () => {
      expect(hasPermission('teacher', 'view_students')).toBe(true);
      expect(hasPermission('teacher', 'view_grades')).toBe(true);
      expect(hasPermission('teacher', 'manage_grades')).toBe(true);
      expect(hasPermission('teacher', 'mark_attendance')).toBe(true);
    });

    it('should restrict student permissions', () => {
      expect(hasPermission('student', 'view_grades')).toBe(true);
      expect(hasPermission('student', 'view_fees')).toBe(true);
      expect(hasPermission('student', 'manage_students')).toBe(false);
      expect(hasPermission('student', 'manage_grades')).toBe(false);
    });

    it('should restrict parent permissions', () => {
      expect(hasPermission('parent', 'view_grades')).toBe(true);
      expect(hasPermission('parent', 'view_fees')).toBe(true);
      expect(hasPermission('parent', 'manage_students')).toBe(false);
      expect(hasPermission('parent', 'manage_fees')).toBe(false);
    });

    it('should grant school_admin approval permissions', () => {
      expect(hasPermission('school_admin', 'approve_principal_transfer')).toBe(true);
      expect(hasPermission('school_admin', 'manage_system_settings')).toBe(true);
    });
  });

  describe('hasAnyPermission', () => {
    it('should return true if any role has permission', () => {
      const roles: AppRole[] = ['teacher', 'student'];
      expect(hasAnyPermission(roles, 'view_grades')).toBe(true);
    });

    it('should return false if no role has permission', () => {
      const roles: AppRole[] = ['student', 'parent'];
      expect(hasAnyPermission(roles, 'manage_students')).toBe(false);
    });
  });

  describe('getRolePermissions', () => {
    it('should return all permissions for admin', () => {
      const permissions = getRolePermissions('admin');
      expect(permissions).toContain('view_students');
      expect(permissions).toContain('manage_students');
      expect(permissions).toContain('manage_system_settings');
      expect(permissions.length).toBeGreaterThan(10);
    });

    it('should return limited permissions for student', () => {
      const permissions = getRolePermissions('student');
      expect(permissions).toContain('view_grades');
      expect(permissions).toContain('view_fees');
      expect(permissions.length).toBeLessThan(5);
    });
  });

  describe('canAccessRoute', () => {
    it('should allow admin to access all routes', () => {
      expect(canAccessRoute('admin', '/students')).toBe(true);
      expect(canAccessRoute('admin', '/grades')).toBe(true);
      expect(canAccessRoute('admin', '/fees')).toBe(true);
      expect(canAccessRoute('admin', '/staff')).toBe(true);
    });

    it('should restrict student route access', () => {
      expect(canAccessRoute('student', '/grades')).toBe(true);
      expect(canAccessRoute('student', '/fees')).toBe(true);
      expect(canAccessRoute('student', '/students')).toBe(false);
      expect(canAccessRoute('student', '/staff')).toBe(false);
    });

    it('should allow access to public routes', () => {
      expect(canAccessRoute('student', '/dashboard')).toBe(true);
      expect(canAccessRoute('parent', '/dashboard')).toBe(true);
    });
  });
});
