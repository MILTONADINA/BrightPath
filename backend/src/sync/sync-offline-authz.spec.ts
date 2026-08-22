import {
  canReadOfflineTable,
  STUDENT_ROSTER_ROLES,
  STAFF_ROSTER_ROLES,
} from './sync-offline-authz';

describe('canReadOfflineTable', () => {
  it('allows non-roster tables for any caller', () => {
    expect(canReadOfflineTable('classes', [])).toBe(true);
    expect(canReadOfflineTable('subjects', ['student'])).toBe(true);
  });

  it('gates the students roster to STUDENT_ROSTER_ROLES', () => {
    for (const role of STUDENT_ROSTER_ROLES) {
      expect(canReadOfflineTable('students', [role])).toBe(true);
    }
    expect(canReadOfflineTable('students', ['student'])).toBe(false);
    expect(canReadOfflineTable('students', ['parent'])).toBe(false);
    expect(canReadOfflineTable('students', [])).toBe(false);
  });

  it('preserves implied teacher access for an assigned class_teacher', () => {
    expect(canReadOfflineTable('students', ['class_teacher'])).toBe(true);
    // Role implication must not widen the admin-only staff directory.
    expect(canReadOfflineTable('staff', ['class_teacher'])).toBe(false);
  });

  it('gates the staff directory to STAFF_ROSTER_ROLES (admin only)', () => {
    for (const role of STAFF_ROSTER_ROLES) {
      expect(canReadOfflineTable('staff', [role])).toBe(true);
    }
    // Teacher can read students but NOT staff.
    expect(canReadOfflineTable('staff', ['teacher'])).toBe(false);
    expect(canReadOfflineTable('staff', ['student'])).toBe(false);
    expect(canReadOfflineTable('staff', [])).toBe(false);
  });
});
