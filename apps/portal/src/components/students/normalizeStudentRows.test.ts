import { describe, it, expect } from 'vitest';
import { normalizeStudentRows, type RawStudentRow } from './normalizeStudentRows';

describe('normalizeStudentRows', () => {
  it('lifts the two-level class from class_sections onto the enrollment', () => {
    const [row] = normalizeStudentRows<RawStudentRow>([
      {
        student_enrollments: [
          { class_sections: { id: 'sec-1', classes: { id: 'cls-9', name: 'Grade 6' } } },
        ],
      },
    ]);
    expect(row.student_enrollments[0].classes).toEqual({ id: 'cls-9', name: 'Grade 6' });
  });

  it('falls back to the status column the backend actually sends, then to active', () => {
    const [fromCurrent] = normalizeStudentRows<RawStudentRow>([{ current_status: 'suspended' }]);
    const [fromNothing] = normalizeStudentRows<RawStudentRow>([{}]);
    expect(fromCurrent.status).toBe('suspended');
    expect(fromNothing.status).toBe('active');
  });

  it('builds the primary guardian name and phone, and reports null when no guardian is linked', () => {
    const [withGuardian, withoutGuardian] = normalizeStudentRows<RawStudentRow>([
      {
        student_guardians: [
          { guardians: { first_name: 'Ruth', last_name: 'Njeri', phone_primary: '+254700000001' } },
        ],
      },
      { student_guardians: [] },
    ]);
    expect(withGuardian.guardianName).toBe('Ruth Njeri');
    expect(withGuardian.guardianPhone).toBe('+254700000001');
    expect(withoutGuardian.guardianName).toBeNull();
    expect(withoutGuardian.guardianPhone).toBeNull();
  });
});
