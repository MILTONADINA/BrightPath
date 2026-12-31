import { APP_ROLES } from '../auth/app-roles';
import {
  isExamLearnerOnly,
  LEARNER_VISIBLE_EXAM_SESSION_STATUSES,
  learnerSessionRelationWhere,
} from './exams-learner-visibility.helper';

/**
 * isExamLearnerOnly: a caller is learner-only only when it holds at least one
 * role and every role is an end-user role (parent, student). Staff, unknown,
 * undefined and empty role sets keep the staff (unfiltered) view.
 */
const LEARNER_ONLY = [APP_ROLES.PARENT, APP_ROLES.STUDENT] as string[];
const ALL_ROLES = [...(Object.values(APP_ROLES) as string[]), 'made_up_role'];
const PROTOTYPE_NAMES = ['constructor', 'toString', '__proto__'];

describe('isExamLearnerOnly (by role)', () => {
  describe.each(ALL_ROLES)('lone role %s', (role) => {
    it(`is ${LEARNER_ONLY.includes(role)}`, () => {
      expect(isExamLearnerOnly([role])).toBe(LEARNER_ONLY.includes(role));
    });
  });

  it.each(PROTOTYPE_NAMES)(
    'treats prototype-named role %s as staff',
    (role) => {
      expect(isExamLearnerOnly([role])).toBe(false);
    },
  );

  it('is true when every role is an end-user role', () => {
    expect(isExamLearnerOnly([APP_ROLES.PARENT, APP_ROLES.STUDENT])).toBe(true);
  });

  it('is false when a parent also holds a staff role (keeps draft view)', () => {
    expect(isExamLearnerOnly([APP_ROLES.PARENT, APP_ROLES.TEACHER])).toBe(
      false,
    );
  });

  it('is false when a student also holds an unknown role', () => {
    expect(isExamLearnerOnly([APP_ROLES.STUDENT, 'made_up_role'])).toBe(false);
  });

  it('holds an empty or undefined role set to the learner view', () => {
    expect(isExamLearnerOnly([])).toBe(true);
    expect(isExamLearnerOnly(undefined)).toBe(true);
  });

  it('learner-only callers get the published-status filter; staff get none', () => {
    expect(
      learnerSessionRelationWhere(isExamLearnerOnly([APP_ROLES.PARENT])),
    ).toEqual({
      exam_sessions: { status: { in: LEARNER_VISIBLE_EXAM_SESSION_STATUSES } },
    });
    expect(
      learnerSessionRelationWhere(isExamLearnerOnly([APP_ROLES.TEACHER])),
    ).toEqual({});
  });
});
