/**
 * Tests for lib/rbac/index.ts — common RBAC patterns and quick permission sets
 */

import { describe, it, expect } from 'vitest';
import {
  isAdmin,
  isTeacher,
  isParent,
  isStudent,
  CAN_MANAGE_STUDENTS,
  CAN_VIEW_STUDENTS,
  CAN_MANAGE_FEES,
  CAN_MANAGE_GRADES,
} from '@/lib/rbac/index';
import { PERMISSIONS } from '@/lib/rbac/permissions';

describe('isAdmin', () => {
  it('returns true for platform_admin role', () => {
    expect(isAdmin(['platform_admin'])).toBe(true);
  });

  it('returns true for principal role', () => {
    expect(isAdmin(['principal'])).toBe(true);
  });

  it('returns true for school_owner role', () => {
    expect(isAdmin(['school_owner'])).toBe(true);
  });

  it('returns true for admin role', () => {
    expect(isAdmin(['admin'])).toBe(true);
  });

  it('returns false for teacher role', () => {
    expect(isAdmin(['teacher'])).toBe(false);
  });

  it('returns false for student role', () => {
    expect(isAdmin(['student'])).toBe(false);
  });

  it('returns true when admin role mixed with others', () => {
    expect(isAdmin(['teacher', 'admin'])).toBe(true);
  });

  it('returns false for empty roles array', () => {
    expect(isAdmin([])).toBe(false);
  });
});

describe('isTeacher', () => {
  it('returns true for teacher role', () => {
    expect(isTeacher(['teacher'])).toBe(true);
  });

  it('returns true for class_teacher role', () => {
    expect(isTeacher(['class_teacher'])).toBe(true);
  });

  it('returns true for hod role', () => {
    expect(isTeacher(['hod'])).toBe(true);
  });

  it('returns false for student role', () => {
    expect(isTeacher(['student'])).toBe(false);
  });

  it('returns false for parent role', () => {
    expect(isTeacher(['parent'])).toBe(false);
  });

  it('returns false for empty roles', () => {
    expect(isTeacher([])).toBe(false);
  });
});

describe('isParent', () => {
  it('returns true for parent role', () => {
    expect(isParent(['parent'])).toBe(true);
  });

  it('returns false for non-parent roles', () => {
    expect(isParent(['teacher'])).toBe(false);
    expect(isParent(['student'])).toBe(false);
    expect(isParent([])).toBe(false);
  });
});

describe('isStudent', () => {
  it('returns true for student role', () => {
    expect(isStudent(['student'])).toBe(true);
  });

  it('returns false for non-student roles', () => {
    expect(isStudent(['teacher'])).toBe(false);
    expect(isStudent(['parent'])).toBe(false);
    expect(isStudent([])).toBe(false);
  });
});

describe('Quick permission sets', () => {
  describe('CAN_MANAGE_STUDENTS', () => {
    it('includes manage, create, and update student permissions', () => {
      expect(CAN_MANAGE_STUDENTS).toContain(PERMISSIONS.STUDENTS_MANAGE);
      expect(CAN_MANAGE_STUDENTS).toContain(PERMISSIONS.STUDENTS_CREATE);
      expect(CAN_MANAGE_STUDENTS).toContain(PERMISSIONS.STUDENTS_UPDATE);
    });
  });

  describe('CAN_VIEW_STUDENTS', () => {
    it('includes view student permission', () => {
      expect(CAN_VIEW_STUDENTS).toContain(PERMISSIONS.STUDENTS_VIEW);
    });
  });

  describe('CAN_MANAGE_FEES', () => {
    it('includes manage, create, and update fee permissions', () => {
      expect(CAN_MANAGE_FEES).toContain(PERMISSIONS.FEES_MANAGE);
      expect(CAN_MANAGE_FEES).toContain(PERMISSIONS.FEES_CREATE);
      expect(CAN_MANAGE_FEES).toContain(PERMISSIONS.FEES_UPDATE);
    });
  });

  describe('CAN_MANAGE_GRADES', () => {
    it('includes manage, create, and update grade permissions', () => {
      expect(CAN_MANAGE_GRADES).toContain(PERMISSIONS.GRADES_MANAGE);
      expect(CAN_MANAGE_GRADES).toContain(PERMISSIONS.GRADES_CREATE);
      expect(CAN_MANAGE_GRADES).toContain(PERMISSIONS.GRADES_UPDATE);
    });
  });
});
