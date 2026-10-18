/**
 * Tests for lib/import/oneroster-mapper.ts
 *
 * Tests mapOneRosterUserToStudent, mapOneRosterUserToStaff,
 * isOneRosterFormat, parseOneRosterRow, mapOneRosterClassToSection,
 * mapOneRosterEnrollmentToInternal, getOneRosterMapping, validateOneRosterData.
 */

import { describe, it, expect } from 'vitest';
import {
  mapOneRosterUserToStudent,
  mapOneRosterUserToStaff as mapStaffForTenantDay,
  isOneRosterFormat,
  parseOneRosterRow,
  mapOneRosterClassToSection,
  mapOneRosterEnrollmentToInternal as mapEnrollmentForTenantDay,
  getOneRosterMapping,
  validateOneRosterData,
} from '@/lib/import/oneroster-mapper';

import type { OneRosterUser, OneRosterClass, OneRosterEnrollment } from '@/lib/import/oneroster-mapper';

const TENANT_DAY = '2031-07-09';
const mapOneRosterUserToStaff = (user: OneRosterUser) =>
  mapStaffForTenantDay(user, TENANT_DAY);
const mapOneRosterEnrollmentToInternal = (enrollment: OneRosterEnrollment) =>
  mapEnrollmentForTenantDay(enrollment, TENANT_DAY);

// Fixtures
function makeUser(overrides: Partial<OneRosterUser> = {}): OneRosterUser {
  return {
    sourcedId: 'u-001',
    status: 'active',
    dateLastModified: '2024-03-01T00:00:00Z',
    enabledUser: 'true',
    givenName: 'Alice',
    familyName: 'Otieno',
    role: 'student',
    ...overrides,
  };
}

function makeClass(overrides: Partial<OneRosterClass> = {}): OneRosterClass {
  return {
    sourcedId: 'cls-001',
    status: 'active',
    dateLastModified: '2024-01-01T00:00:00Z',
    title: 'Grade 6A',
    classType: 'homeroom',
    schoolSourcedId: 'school-001',
    ...overrides,
  };
}

function makeEnrollment(overrides: Partial<OneRosterEnrollment> = {}): OneRosterEnrollment {
  return {
    sourcedId: 'enr-001',
    status: 'active',
    dateLastModified: '2024-01-01T00:00:00Z',
    classSourcedId: 'cls-001',
    schoolSourcedId: 'school-001',
    userSourcedId: 'u-001',
    role: 'student',
    ...overrides,
  };
}

describe('lib/import/oneroster-mapper.ts', () => {
  // ===== mapOneRosterUserToStudent =====
  describe('mapOneRosterUserToStudent', () => {
    it('maps basic student fields', () => {
      const user = makeUser({ email: 'alice@school.edu' });
      const result = mapOneRosterUserToStudent(user);
      expect(result.full_name).toBe('Alice Otieno');
      expect(result.email).toBe('alice@school.edu');
      expect(result.external_source).toBe('oneroster');
      expect(result.external_system_id).toBe('u-001');
    });

    it('throws when role is not student', () => {
      const teacher = makeUser({ role: 'teacher' });
      expect(() => mapOneRosterUserToStudent(teacher)).toThrow('User is not a student');
    });

    it('uses identifier as admission_number when provided', () => {
      const user = makeUser({ identifier: 'ADM-999' });
      const result = mapOneRosterUserToStudent(user);
      expect(result.admission_number).toBe('ADM-999');
    });

    it('falls back to sourcedId for admission_number', () => {
      const user = makeUser({ identifier: undefined });
      const result = mapOneRosterUserToStudent(user);
      expect(result.admission_number).toBe('u-001');
    });

    it('sets status=active for active + enabled users', () => {
      const user = makeUser({ status: 'active' });
      const result = mapOneRosterUserToStudent(user);
      expect(result.status).toBe('active');
    });

    it('sets status=inactive for tobedeleted users', () => {
      const user = makeUser({ status: 'tobedeleted' });
      const result = mapOneRosterUserToStudent(user);
      expect(result.status).toBe('inactive');
    });

    it('sets email=null when email not provided', () => {
      const user = makeUser({ email: undefined });
      const result = mapOneRosterUserToStudent(user);
      expect(result.email).toBeNull();
    });

    it('sets phone=null when neither sms nor phone provided', () => {
      const user = makeUser({ sms: undefined, phone: undefined });
      const result = mapOneRosterUserToStudent(user);
      expect(result.phone).toBeNull();
    });

    it('prefers sms over phone', () => {
      const user = makeUser({ sms: '0700111222', phone: '0700333444' });
      const result = mapOneRosterUserToStudent(user);
      expect(result.phone).toBe('0700111222');
    });
  });

  // ===== mapOneRosterUserToStaff =====
  describe('mapOneRosterUserToStaff', () => {
    it('maps teacher to staff record', () => {
      const user = makeUser({ role: 'teacher', email: 'teacher@school.edu' });
      const result = mapOneRosterUserToStaff(user);
      expect(result.full_name).toBe('Alice Otieno');
      expect(result.email).toBe('teacher@school.edu');
      expect(result.role).toBe('teacher');
      expect(result.external_source).toBe('oneroster');
    });

    it('maps administrator to admin role', () => {
      const admin = makeUser({ role: 'administrator', email: 'admin@school.edu' });
      const result = mapOneRosterUserToStaff(admin);
      expect(result.role).toBe('admin');
    });

    it('maps aide to teacher role', () => {
      const aide = makeUser({ role: 'aide', email: 'aide@school.edu' });
      const result = mapOneRosterUserToStaff(aide);
      expect(result.role).toBe('teacher');
    });

    it('throws when role is student', () => {
      const student = makeUser({ role: 'student' });
      expect(() => mapOneRosterUserToStaff(student)).toThrow('User is not staff');
    });

    it('throws when role is guardian/parent', () => {
      expect(() => mapOneRosterUserToStaff(makeUser({ role: 'guardian' }))).toThrow();
      expect(() => mapOneRosterUserToStaff(makeUser({ role: 'parent' }))).toThrow();
    });

    it('sets phone=null when missing', () => {
      const user = makeUser({ role: 'teacher', email: 't@s.edu', sms: undefined, phone: undefined });
      const result = mapOneRosterUserToStaff(user);
      expect(result.phone).toBeNull();
    });

    it('uses the caller-supplied tenant day for the missing hire day', () => {
      const result = mapOneRosterUserToStaff(makeUser({ role: 'teacher', email: 't@s.edu' }));
      expect(result.hire_date).toBe(TENANT_DAY);
    });
  });

  // ===== isOneRosterFormat =====
  describe('isOneRosterFormat', () => {
    it('detects users.csv format', () => {
      const headers = ['sourcedId', 'givenName', 'familyName', 'role', 'status'];
      const result = isOneRosterFormat(headers);
      expect(result.isOneRoster).toBe(true);
      expect(result.entityType).toBe('users');
    });

    it('detects classes.csv format', () => {
      const headers = ['sourcedId', 'title', 'classType', 'schoolSourcedId', 'status'];
      const result = isOneRosterFormat(headers);
      expect(result.isOneRoster).toBe(true);
      expect(result.entityType).toBe('classes');
    });

    it('detects enrollments.csv format', () => {
      const headers = ['sourcedId', 'classSourcedId', 'userSourcedId', 'schoolSourcedId', 'role'];
      const result = isOneRosterFormat(headers);
      expect(result.isOneRoster).toBe(true);
      expect(result.entityType).toBe('enrollments');
    });

    it('returns isOneRoster=false for unknown format', () => {
      const headers = ['first_name', 'last_name', 'admission_number'];
      const result = isOneRosterFormat(headers);
      expect(result.isOneRoster).toBe(false);
    });

    it('is case-insensitive', () => {
      const headers = ['SOURCEDID', 'GIVENNAME', 'FAMILYNAME', 'ROLE', 'STATUS'];
      const result = isOneRosterFormat(headers);
      expect(result.isOneRoster).toBe(true);
      expect(result.entityType).toBe('users');
    });
  });

  // ===== parseOneRosterRow =====
  describe('parseOneRosterRow', () => {
    it('parses a users row', () => {
      const row = {
        sourcedId: 'u-100',
        status: 'active',
        dateLastModified: '2024-01-01',
        enabledUser: 'true',
        givenName: 'Bob',
        familyName: 'Mwangi',
        role: 'student',
      };
      const result = parseOneRosterRow(row, 'users') as OneRosterUser;
      expect(result.sourcedId).toBe('u-100');
      expect(result.givenName).toBe('Bob');
    });

    it('parses a classes row', () => {
      const row = {
        sourcedId: 'cls-100',
        status: 'active',
        dateLastModified: '2024-01-01',
        title: 'Maths 8',
        classType: 'scheduled',
        schoolSourcedId: 'sch-1',
      };
      const result = parseOneRosterRow(row, 'classes') as OneRosterClass;
      expect(result.title).toBe('Maths 8');
    });

    it('parses an enrollments row', () => {
      const row = {
        sourcedId: 'enr-100',
        status: 'active',
        dateLastModified: '2024-01-01',
        classSourcedId: 'cls-1',
        schoolSourcedId: 'sch-1',
        userSourcedId: 'u-1',
        role: 'student',
      };
      const result = parseOneRosterRow(row, 'enrollments') as OneRosterEnrollment;
      expect(result.classSourcedId).toBe('cls-1');
    });

    it('handles lowercase field names (case-insensitive headers)', () => {
      const row = { sourcedid: 'u-200', givenname: 'Caro', familyname: 'Njoroge', role: 'teacher' };
      const result = parseOneRosterRow(row, 'users') as OneRosterUser;
      expect(result.sourcedId).toBe('u-200');
    });
  });

  // ===== mapOneRosterClassToSection =====
  describe('mapOneRosterClassToSection', () => {
    it('maps class title to section name', () => {
      const cls = makeClass({ title: 'Grade 7B', classCode: 'G7B' });
      const result = mapOneRosterClassToSection(cls);
      expect(result.name).toBe('Grade 7B');
      expect(result.section_code).toBe('G7B');
    });

    it('falls back to sourcedId for section_code when classCode missing', () => {
      const cls = makeClass({ classCode: undefined });
      const result = mapOneRosterClassToSection(cls);
      expect(result.section_code).toBe('cls-001');
    });

    it('sets external_source=oneroster', () => {
      const result = mapOneRosterClassToSection(makeClass());
      expect(result.external_source).toBe('oneroster');
    });

    it('sets status=active for active class', () => {
      const result = mapOneRosterClassToSection(makeClass({ status: 'active' }));
      expect(result.status).toBe('active');
    });

    it('sets status=inactive for tobedeleted class', () => {
      const result = mapOneRosterClassToSection(makeClass({ status: 'tobedeleted' }));
      expect(result.status).toBe('inactive');
    });

    it('parses grades from comma-separated string', () => {
      const cls = makeClass({ grades: 'G1,G2,G3' });
      const result = mapOneRosterClassToSection(cls);
      expect(result.metadata.grades).toEqual(['G1', 'G2', 'G3']);
    });

    it('parses subjects from comma-separated string', () => {
      const cls = makeClass({ subjects: 'Math, Science' });
      const result = mapOneRosterClassToSection(cls);
      expect(result.metadata.subjects).toEqual(['Math', 'Science']);
    });

    it('returns empty arrays for missing grades/subjects/periods/term_ids', () => {
      const result = mapOneRosterClassToSection(makeClass());
      expect(result.metadata.grades).toEqual([]);
      expect(result.metadata.subjects).toEqual([]);
      expect(result.metadata.term_ids).toEqual([]);
      expect(result.metadata.periods).toEqual([]);
    });

    it('sets location=null when not provided', () => {
      const result = mapOneRosterClassToSection(makeClass({ location: undefined }));
      expect(result.location).toBeNull();
    });
  });

  // ===== mapOneRosterEnrollmentToInternal =====
  describe('mapOneRosterEnrollmentToInternal', () => {
    it('maps basic enrollment fields', () => {
      const enr = makeEnrollment();
      const result = mapOneRosterEnrollmentToInternal(enr);
      expect(result.student_external_id).toBe('u-001');
      expect(result.class_external_id).toBe('cls-001');
      expect(result.external_source).toBe('oneroster');
    });

    it('maps is_primary correctly', () => {
      const primary = makeEnrollment({ primary: 'true' });
      expect(mapOneRosterEnrollmentToInternal(primary).is_primary).toBe(true);

      const notPrimary = makeEnrollment({ primary: 'false' });
      expect(mapOneRosterEnrollmentToInternal(notPrimary).is_primary).toBe(false);
    });

    it('sets enrollment_date from beginDate when provided', () => {
      const enr = makeEnrollment({ beginDate: '2024-09-01' });
      const result = mapOneRosterEnrollmentToInternal(enr);
      expect(result.enrollment_date).toBe('2024-09-01');
    });

    it('uses the caller-supplied tenant day when beginDate is absent', () => {
      expect(mapOneRosterEnrollmentToInternal(makeEnrollment()).enrollment_date)
        .toBe(TENANT_DAY);
    });

    it('sets end_date=null when endDate missing', () => {
      const enr = makeEnrollment({ endDate: undefined });
      const result = mapOneRosterEnrollmentToInternal(enr);
      expect(result.end_date).toBeNull();
    });

    it('maps status correctly', () => {
      expect(mapOneRosterEnrollmentToInternal(makeEnrollment({ status: 'active' })).status).toBe('active');
      expect(mapOneRosterEnrollmentToInternal(makeEnrollment({ status: 'tobedeleted' })).status).toBe('inactive');
    });
  });

  // ===== getOneRosterMapping =====
  describe('getOneRosterMapping', () => {
    it('returns users mapping with sourcedId -> external_system_id', () => {
      const mapping = getOneRosterMapping('users');
      expect(mapping['sourcedId']).toBe('external_system_id');
      expect(mapping['givenName']).toBe('first_name');
      expect(mapping['familyName']).toBe('last_name');
    });

    it('returns classes mapping with title -> name', () => {
      const mapping = getOneRosterMapping('classes');
      expect(mapping['title']).toBe('name');
      expect(mapping['classCode']).toBe('section_code');
    });

    it('returns enrollments mapping with userSourcedId -> student_id', () => {
      const mapping = getOneRosterMapping('enrollments');
      expect(mapping['userSourcedId']).toBe('student_id');
      expect(mapping['classSourcedId']).toBe('class_id');
    });

    it('returns empty object for unknown entity type', () => {
      const mapping = getOneRosterMapping('orgs' as 'users');
      expect(mapping).toEqual({});
    });
  });

  // ===== validateOneRosterData =====
  describe('validateOneRosterData', () => {
    it('returns valid=true for complete users row', () => {
      const row = { sourcedId: 'u-1', givenName: 'Alice', familyName: 'K', role: 'student' };
      const result = validateOneRosterData(row, 'users');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('returns errors for missing users required fields', () => {
      const result = validateOneRosterData({}, 'users');
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some(e => e.includes('sourcedId'))).toBe(true);
    });

    it('returns valid=true for complete classes row', () => {
      const row = { sourcedId: 'c-1', title: 'Grade 5', classType: 'homeroom', schoolSourcedId: 'sch-1' };
      const result = validateOneRosterData(row, 'classes');
      expect(result.valid).toBe(true);
    });

    it('returns errors for missing classes required fields', () => {
      const result = validateOneRosterData({ sourcedId: 'c-1' }, 'classes');
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('title'))).toBe(true);
    });

    it('returns valid=true for complete enrollments row', () => {
      const row = { sourcedId: 'e-1', classSourcedId: 'c-1', userSourcedId: 'u-1', role: 'student' };
      const result = validateOneRosterData(row, 'enrollments');
      expect(result.valid).toBe(true);
    });

    it('returns errors for missing enrollments required fields', () => {
      const result = validateOneRosterData({}, 'enrollments');
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('classSourcedId'))).toBe(true);
    });

    it('accepts lowercase field names', () => {
      const row = { sourcedid: 'u-1', givenname: 'Alice', familyname: 'K', role: 'student' };
      const result = validateOneRosterData(row, 'users');
      expect(result.valid).toBe(true);
    });
  });
});
