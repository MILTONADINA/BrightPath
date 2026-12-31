import { APP_ROLES } from '../auth/app-roles';
import { isStudentOnlyCaller } from './tvet-attachments.helpers';

/**
 * isStudentOnlyCaller: true only when every attached role is an end-user role
 * (parent, student). Staff, unknown and empty role sets are not student-only.
 * Expected outcomes are explicit, not derived from LEARNER_ROLES.
 */
const STUDENT_ONLY = [APP_ROLES.PARENT, APP_ROLES.STUDENT] as string[];
const ALL_ROLES = [...(Object.values(APP_ROLES) as string[]), 'made_up_role'];
const PROTOTYPE_NAMES = ['constructor', 'toString', '__proto__'];

describe('isStudentOnlyCaller (by role)', () => {
  describe.each(ALL_ROLES)('lone role %s', (role) => {
    it(`is ${STUDENT_ONLY.includes(role)}`, () => {
      expect(isStudentOnlyCaller([role])).toBe(STUDENT_ONLY.includes(role));
    });
  });

  it.each(PROTOTYPE_NAMES)(
    'treats prototype-named role %s as not student-only',
    (role) => {
      expect(isStudentOnlyCaller([role])).toBe(false);
    },
  );

  it('is true when every role is an end-user role', () => {
    expect(isStudentOnlyCaller([APP_ROLES.PARENT, APP_ROLES.STUDENT])).toBe(
      true,
    );
  });

  it('is false when a parent also holds a staff role', () => {
    expect(isStudentOnlyCaller([APP_ROLES.PARENT, APP_ROLES.TEACHER])).toBe(
      false,
    );
  });

  it('is false when a student also holds an unknown role', () => {
    expect(isStudentOnlyCaller([APP_ROLES.STUDENT, 'made_up_role'])).toBe(
      false,
    );
  });

  it('FR-009.a is true for an empty role set', () => {
    expect(isStudentOnlyCaller([])).toBe(true);
  });
});
