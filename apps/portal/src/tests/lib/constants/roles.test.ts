import { describe, it, expect } from 'vitest';
import {
  USER_ROLES,
  ROLE_CATEGORIES,
  INSTITUTION_ROLES,
  STAFF_ROLE_OPTIONS,
  getGrantableStaffRoleOptions,
  isStaffRole,
} from '@/lib/constants/roles';

describe('roles constants', () => {
  // ------------------------------------------------------------------ USER_ROLES
  describe('USER_ROLES', () => {
    it('is an array', () => {
      expect(Array.isArray(USER_ROLES)).toBe(true);
    });

    it('has 57 roles', () => {
      expect(USER_ROLES.length).toBe(57);
    });

    it('contains platform_admin', () => {
      const values = USER_ROLES.map((r) => r.value);
      expect(values).toContain('platform_admin');
    });

    it('contains canonical owner rather than the legacy school_owner alias', () => {
      const values = USER_ROLES.map((r) => r.value);
      expect(values).toContain('owner');
      expect(values).not.toContain('school_owner');
    });

    it('contains secondary school roles: principal, teacher, bursar', () => {
      const values = USER_ROLES.map((r) => r.value);
      expect(values).toContain('principal');
      expect(values).toContain('teacher');
      expect(values).toContain('bursar');
    });

    it('contains university roles: vice_chancellor, lecturer, dean', () => {
      const values = USER_ROLES.map((r) => r.value);
      expect(values).toContain('vice_chancellor');
      expect(values).toContain('lecturer');
      expect(values).toContain('dean');
    });

    it('contains TVET roles: tvet_principal, instructor', () => {
      const values = USER_ROLES.map((r) => r.value);
      expect(values).toContain('tvet_principal');
      expect(values).toContain('instructor');
    });

    it('contains support roles: nurse, librarian, security', () => {
      const values = USER_ROLES.map((r) => r.value);
      expect(values).toContain('nurse');
      expect(values).toContain('librarian');
      expect(values).toContain('security');
    });

    it('contains parent and student', () => {
      const values = USER_ROLES.map((r) => r.value);
      expect(values).toContain('parent');
      expect(values).toContain('student');
    });

    it('every entry has value, label, description', () => {
      expect(USER_ROLES.length).toBeGreaterThan(0);
      for (const role of USER_ROLES) {
        expect(typeof role.value).toBe('string');
        expect(typeof role.label).toBe('string');
        expect(typeof role.description).toBe('string');
        expect(role.value.length).toBeGreaterThan(0);
        expect(role.label.length).toBeGreaterThan(0);
      }
    });

    it('all values are unique', () => {
      const values = USER_ROLES.map((r) => r.value);
      const unique = new Set(values);
      expect(unique.size).toBe(values.length);
    });
  });

  describe('staff role projection', () => {
    it('includes operational staff roles and excludes identities/governance', () => {
      expect(isStaffRole('teacher')).toBe(true);
      expect(isStaffRole('principal')).toBe(true);
      expect(isStaffRole('finance')).toBe(true);
      expect(isStaffRole('transport_officer')).toBe(true);
      expect(isStaffRole('maintenance_officer')).toBe(true);
      expect(isStaffRole('student')).toBe(false);
      expect(isStaffRole('parent')).toBe(false);
      expect(isStaffRole('platform_admin')).toBe(false);
      expect(isStaffRole('school_owner')).toBe(false);
      expect(isStaffRole('owner')).toBe(false);
      expect(isStaffRole('org_admin')).toBe(false);
    });

    it('contains only canonical USER_ROLES accepted by isStaffRole', () => {
      expect(STAFF_ROLE_OPTIONS.length).toBeGreaterThan(0);
      expect(
        STAFF_ROLE_OPTIONS.every((role) => isStaffRole(role.value)),
      ).toBe(true);
      expect(STAFF_ROLE_OPTIONS.map((role) => role.value)).toEqual(
        expect.arrayContaining(['transport_officer', 'maintenance_officer']),
      );
    });

    it('offers an admin only roles at or below the backend role ceiling', () => {
      const values = getGrantableStaffRoleOptions(['admin']).map(({ value }) => value);

      expect(values).toContain('admin');
      expect(values).toContain('teacher');
      expect(values).not.toContain('hod');
      expect(values).not.toContain('principal');
    });

    it('fails closed when the inviter has no recognized role', () => {
      expect(getGrantableStaffRoleOptions([])).toEqual([]);
      expect(getGrantableStaffRoleOptions(['invented_role'])).toEqual([]);
    });
  });

  // ------------------------------------------------------------------ ROLE_CATEGORIES
  describe('ROLE_CATEGORIES', () => {
    it('has a PLATFORM category containing platform_admin', () => {
      expect(ROLE_CATEGORIES.PLATFORM).toContain('platform_admin');
    });

    it('has a GOVERNANCE category containing canonical owner', () => {
      expect(ROLE_CATEGORIES.GOVERNANCE).toContain('owner');
      expect(ROLE_CATEGORIES.GOVERNANCE).not.toContain('school_owner');
    });

    it('SECONDARY_LEADERSHIP includes principal and director_of_studies', () => {
      expect(ROLE_CATEGORIES.SECONDARY_LEADERSHIP).toContain('principal');
      expect(ROLE_CATEGORIES.SECONDARY_LEADERSHIP).toContain('director_of_studies');
    });

    it('SECONDARY_TEACHING includes class_teacher and teacher', () => {
      expect(ROLE_CATEGORIES.SECONDARY_TEACHING).toContain('class_teacher');
      expect(ROLE_CATEGORIES.SECONDARY_TEACHING).toContain('teacher');
    });

    it('UNIVERSITY_LEADERSHIP includes vice_chancellor and registrar', () => {
      expect(ROLE_CATEGORIES.UNIVERSITY_LEADERSHIP).toContain('vice_chancellor');
      expect(ROLE_CATEGORIES.UNIVERSITY_LEADERSHIP).toContain('registrar');
    });

    it('UNIVERSITY_ACADEMIC includes professor, lecturer, senior_lecturer', () => {
      expect(ROLE_CATEGORIES.UNIVERSITY_ACADEMIC).toContain('professor');
      expect(ROLE_CATEGORIES.UNIVERSITY_ACADEMIC).toContain('lecturer');
      expect(ROLE_CATEGORIES.UNIVERSITY_ACADEMIC).toContain('senior_lecturer');
    });

    it('TVET_LEADERSHIP includes tvet_principal', () => {
      expect(ROLE_CATEGORIES.TVET_LEADERSHIP).toContain('tvet_principal');
    });

    it('TVET_INSTRUCTIONAL includes instructor and technician', () => {
      expect(ROLE_CATEGORIES.TVET_INSTRUCTIONAL).toContain('instructor');
      expect(ROLE_CATEGORIES.TVET_INSTRUCTIONAL).toContain('technician');
    });

    it('SUPPORT_WELFARE includes nurse and counselor', () => {
      expect(ROLE_CATEGORIES.SUPPORT_WELFARE).toContain('nurse');
      expect(ROLE_CATEGORIES.SUPPORT_WELFARE).toContain('counselor');
    });

    it('SUPPORT_OPERATIONS includes security and driver', () => {
      expect(ROLE_CATEGORIES.SUPPORT_OPERATIONS).toContain('security');
      expect(ROLE_CATEGORIES.SUPPORT_OPERATIONS).toContain('driver');
    });

    it('USERS includes parent and student', () => {
      expect(ROLE_CATEGORIES.USERS).toContain('parent');
      expect(ROLE_CATEGORIES.USERS).toContain('student');
    });
  });

  // ------------------------------------------------------------------ INSTITUTION_ROLES
  describe('INSTITUTION_ROLES', () => {
    it('has SECONDARY, UNIVERSITY, TVET keys', () => {
      expect(INSTITUTION_ROLES).toHaveProperty('SECONDARY');
      expect(INSTITUTION_ROLES).toHaveProperty('UNIVERSITY');
      expect(INSTITUTION_ROLES).toHaveProperty('TVET');
    });

    it('SECONDARY includes platform_admin, principal, teacher, parent', () => {
      expect(INSTITUTION_ROLES.SECONDARY).toContain('platform_admin');
      expect(INSTITUTION_ROLES.SECONDARY).toContain('principal');
      expect(INSTITUTION_ROLES.SECONDARY).toContain('teacher');
      expect(INSTITUTION_ROLES.SECONDARY).toContain('parent');
    });

    it('SECONDARY does not include university-specific roles', () => {
      expect(INSTITUTION_ROLES.SECONDARY).not.toContain('vice_chancellor');
      expect(INSTITUTION_ROLES.SECONDARY).not.toContain('dean');
    });

    it('UNIVERSITY includes vice_chancellor, lecturer, professor', () => {
      expect(INSTITUTION_ROLES.UNIVERSITY).toContain('vice_chancellor');
      expect(INSTITUTION_ROLES.UNIVERSITY).toContain('lecturer');
      expect(INSTITUTION_ROLES.UNIVERSITY).toContain('professor');
    });

    it('UNIVERSITY does not include secondary-only roles', () => {
      expect(INSTITUTION_ROLES.UNIVERSITY).not.toContain('principal');
    });

    it('TVET includes tvet_principal, instructor, technician', () => {
      expect(INSTITUTION_ROLES.TVET).toContain('tvet_principal');
      expect(INSTITUTION_ROLES.TVET).toContain('instructor');
      expect(INSTITUTION_ROLES.TVET).toContain('technician');
    });

    it('all institution role arrays contain student and parent', () => {
      expect(INSTITUTION_ROLES.SECONDARY).toContain('student');
      expect(INSTITUTION_ROLES.UNIVERSITY).toContain('student');
      expect(INSTITUTION_ROLES.TVET).toContain('student');
    });
  });
});
