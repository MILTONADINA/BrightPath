import { BadRequestException } from '@nestjs/common';
import { APP_ROLES, ROLE_HIERARCHY } from '../auth/app-roles';
import { requireStudentIdForNonStaff } from './require-student-id.util';

const RANK_PROBE_ROLE = 'rank_probe_role';
const LEARNER_ONLY = [APP_ROLES.PARENT, APP_ROLES.STUDENT] as string[];
const ALL_ROLES = [...(Object.values(APP_ROLES) as string[]), 'made_up_role'];

describe('requireStudentIdForNonStaff', () => {
  describe.each(LEARNER_ONLY)('lone learner role %s', (role) => {
    it('is rejected without a studentId', () => {
      expect(() => requireStudentIdForNonStaff([role])).toThrow(
        BadRequestException,
      );
    });
  });

  describe.each(ALL_ROLES.filter((role) => !LEARNER_ONLY.includes(role)))(
    'lone staff or unknown role %s without studentId',
    (role) => {
      it('is not rejected (tenant-wide list)', () => {
        expect(() => requireStudentIdForNonStaff([role])).not.toThrow();
      });
    },
  );

  describe('rank-only role (level >= 80, not in LEARNER_ROLES)', () => {
    beforeEach(() => {
      ROLE_HIERARCHY[RANK_PROBE_ROLE] = 90;
    });
    afterEach(() => {
      delete ROLE_HIERARCHY[RANK_PROBE_ROLE];
    });

    it('is not learner-only, so a missing studentId is allowed', () => {
      expect(() =>
        requireStudentIdForNonStaff([RANK_PROBE_ROLE]),
      ).not.toThrow();
    });
  });

  it('a parent plus a staff role is not learner-only', () => {
    expect(() =>
      requireStudentIdForNonStaff([APP_ROLES.PARENT, APP_ROLES.ADMIN]),
    ).not.toThrow();
  });

  it('empty roles are not learner-only', () => {
    expect(() => requireStudentIdForNonStaff([])).not.toThrow();
    expect(() => requireStudentIdForNonStaff(undefined)).not.toThrow();
  });

  it('a supplied studentId always passes', () => {
    expect(() =>
      requireStudentIdForNonStaff([APP_ROLES.PARENT], 'student-1'),
    ).not.toThrow();
  });
});
