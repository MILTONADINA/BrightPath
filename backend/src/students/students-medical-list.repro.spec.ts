import { STUDENTS_LIST_SELECT } from './students-list-select';

/**
 * Convergence repro, module students (cycles 1-2). The student list must
 * project only the primary guardian. (The CSV medical-routing case moved to
 * students-create-with-profile-medical.spec.ts, INV-SEC-063.)
 */

type Row = Record<string, unknown>;

describe('students repro: list projection (INV-TENANCY-013 / INV-TRUTH-004 / NEW-CLAUSE PII)', () => {
  it('student list projects only the primary guardian contact (header contract: primary-guardian line)', () => {
    const guardians = STUDENTS_LIST_SELECT.student_guardians as Row;
    const where = guardians.where as Row | undefined;
    const narrowed = where?.is_primary_contact === true || guardians.take === 1;
    expect(narrowed).toBe(true);
  });
});
