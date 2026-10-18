/**
 * Tests for lib/import/oneroster.ts
 *
 * Tests mapOneRosterRole, mapOneRosterUserToStudent, mapOneRosterUserToStaff,
 * detectOneRosterFormat.
 */

import { describe, it, expect } from 'vitest';
import {
  mapOneRosterRole,
  mapOneRosterUserToStudent as mapStudentForTenantDay,
  mapOneRosterUserToStaff as mapStaffForTenantDay,
  detectOneRosterFormat,
} from '@/lib/import/oneroster';

import type { OneRosterUser } from '@/lib/import/oneroster';

const TENANT_DAY = '2031-07-09';
const mapOneRosterUserToStudent = (user: OneRosterUser) =>
  mapStudentForTenantDay(user, TENANT_DAY);
const mapOneRosterUserToStaff = (user: OneRosterUser) =>
  mapStaffForTenantDay(user, TENANT_DAY);

// Minimal valid OneRosterUser fixture
function makeUser(overrides: Partial<OneRosterUser> = {}): OneRosterUser {
  return {
    sourcedId: 'src-001',
    status: 'active',
    dateLastModified: '2024-01-15T00:00:00Z',
    enabledUser: 'true',
    username: 'alice',
    givenName: 'Alice',
    familyName: 'Kamau',
    role: 'student',
    ...overrides,
  };
}

describe('lib/import/oneroster.ts', () => {
  // ===== mapOneRosterRole =====
  describe('mapOneRosterRole', () => {
    it('maps student -> student', () => {
      expect(mapOneRosterRole('student')).toBe('student');
    });

    it('maps teacher -> teacher', () => {
      expect(mapOneRosterRole('teacher')).toBe('teacher');
    });

    it('maps administrator -> admin', () => {
      expect(mapOneRosterRole('administrator')).toBe('admin');
    });

    it('maps principal -> principal', () => {
      expect(mapOneRosterRole('principal')).toBe('principal');
    });

    it('maps parent -> parent', () => {
      expect(mapOneRosterRole('parent')).toBe('parent');
    });

    it('maps guardian -> parent', () => {
      expect(mapOneRosterRole('guardian')).toBe('parent');
    });

    it('is case-insensitive', () => {
      expect(mapOneRosterRole('STUDENT')).toBe('student');
      expect(mapOneRosterRole('Teacher')).toBe('teacher');
    });

    it('defaults to student for unknown roles', () => {
      expect(mapOneRosterRole('unknown_role')).toBe('student');
    });
  });

  // ===== mapOneRosterUserToStudent =====
  describe('mapOneRosterUserToStudent', () => {
    it('maps givenName + familyName to full_name', () => {
      const user = makeUser({ givenName: 'Alice', familyName: 'Kamau' });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.full_name).toBe('Alice Kamau');
    });

    it('throws when role is not student', () => {
      const teacher = makeUser({ role: 'teacher' });
      expect(() => mapOneRosterUserToStudent(teacher)).toThrow();
    });

    it('uses identifier as admission_number when available', () => {
      const user = makeUser({ identifier: 'ADM-007' });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.admission_number).toBe('ADM-007');
    });

    it('falls back to sourcedId when identifier is missing', () => {
      const user = makeUser({ identifier: undefined });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.admission_number).toBe('src-001');
    });

    it('sets status=active when status=active and enabledUser=true', () => {
      const user = makeUser({ status: 'active', enabledUser: 'true' });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.status).toBe('active');
    });

    it('sets status=inactive when enabledUser=false', () => {
      const user = makeUser({ enabledUser: 'false' });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.status).toBe('inactive');
    });

    it('sets status=inactive when status is not active', () => {
      const user = makeUser({ status: 'tobedeleted', enabledUser: 'true' });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.status).toBe('inactive');
    });

    it('maps email field', () => {
      const user = makeUser({ email: 'alice@school.edu' });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.email).toBe('alice@school.edu');
    });

    it('maps sms as phone, falling back to phone field', () => {
      const userWithSms = makeUser({ sms: '0712345678' });
      const resultSms = mapOneRosterUserToStudent(userWithSms) as Record<string, unknown>;
      expect(resultSms.phone).toBe('0712345678');

      const userWithPhone = makeUser({ phone: '0787654321' });
      const resultPhone = mapOneRosterUserToStudent(userWithPhone) as Record<string, unknown>;
      expect(resultPhone.phone).toBe('0787654321');
    });

    it('sets phone=undefined when neither sms nor phone present', () => {
      const user = makeUser({ sms: undefined, phone: undefined });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.phone).toBeUndefined();
    });

    it('extracts admission_date from dateLastModified', () => {
      const user = makeUser({ dateLastModified: '2024-06-15T10:30:00Z' });
      const result = mapOneRosterUserToStudent(user) as Record<string, unknown>;
      expect(result.admission_date).toBe('2024-06-15');
    });

    it('uses the caller-supplied tenant day when OneRoster has no modified day', () => {
      const result = mapOneRosterUserToStudent(makeUser({ dateLastModified: '' })) as Record<string, unknown>;
      expect(result.admission_date).toBe(TENANT_DAY);
    });
  });

  // ===== mapOneRosterUserToStaff =====
  describe('mapOneRosterUserToStaff', () => {
    it('maps teacher role correctly', () => {
      const user = makeUser({ role: 'teacher', email: 't@school.edu' });
      const result = mapOneRosterUserToStaff(user) as Record<string, unknown>;
      expect(result.full_name).toBe('Alice Kamau');
      expect(result.email).toBe('t@school.edu');
    });

    it('throws when role is student', () => {
      const student = makeUser({ role: 'student' });
      expect(() => mapOneRosterUserToStaff(student)).toThrow();
    });

    it('throws when role is parent/guardian', () => {
      const parent = makeUser({ role: 'parent' });
      expect(() => mapOneRosterUserToStaff(parent)).toThrow();
    });

    it('maps administrator role', () => {
      const admin = makeUser({ role: 'administrator', email: 'admin@school.edu' });
      const result = mapOneRosterUserToStaff(admin) as Record<string, unknown>;
      expect(result).toBeTruthy();
    });

    it('sets hire_date from dateLastModified', () => {
      const user = makeUser({ role: 'teacher', email: 't@s.edu', dateLastModified: '2023-09-01T00:00:00Z' });
      const result = mapOneRosterUserToStaff(user) as Record<string, unknown>;
      expect(result.hire_date).toBe('2023-09-01');
    });

    it('uses the caller-supplied tenant day when staff has no modified day', () => {
      const result = mapOneRosterUserToStaff(makeUser({
        role: 'teacher', email: 't@s.edu', dateLastModified: '',
      })) as Record<string, unknown>;
      expect(result.hire_date).toBe(TENANT_DAY);
    });

    it('maps sms as phone', () => {
      const user = makeUser({ role: 'teacher', email: 't@s.edu', sms: '0799000111' });
      const result = mapOneRosterUserToStaff(user) as Record<string, unknown>;
      expect(result.phone).toBe('0799000111');
    });
  });

  // ===== detectOneRosterFormat =====
  describe('detectOneRosterFormat', () => {
    const requiredHeaders = ['sourcedId', 'status', 'dateLastModified', 'givenName', 'familyName'];

    it('returns true when all required OneRoster headers present', () => {
      expect(detectOneRosterFormat(requiredHeaders)).toBe(true);
    });

    it('is case-insensitive for header detection', () => {
      const upperHeaders = requiredHeaders.map(h => h.toUpperCase());
      expect(detectOneRosterFormat(upperHeaders)).toBe(true);
    });

    it('returns false when one required header is missing', () => {
      const partial = requiredHeaders.filter(h => h !== 'givenName');
      expect(detectOneRosterFormat(partial)).toBe(false);
    });

    it('returns false for empty headers', () => {
      expect(detectOneRosterFormat([])).toBe(false);
    });

    it('returns true when extra headers are present', () => {
      const extended = [...requiredHeaders, 'email', 'phone', 'role'];
      expect(detectOneRosterFormat(extended)).toBe(true);
    });
  });
});
