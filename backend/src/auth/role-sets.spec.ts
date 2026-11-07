import type { PrismaService } from '../prisma/prisma.service';
import { studentListScopeWhere } from '../common/student-list-scope.helper';
import {
  readerAuthorityIn,
  TEACHER_BOUND_ROLES,
} from '../common/guards/student-read-relationship';
import { isLearnerOnly } from '../grades/grades-learner-visibility.helper';
import { APP_ROLES, ROLE_HIERARCHY } from './app-roles';
import { LEARNER_ROLES, SCHOOL_WIDE_STUDENT_READ_ROLES } from './role-sets';

/**
 * Old decision formulas, kept verbatim so the explicit sets are proven to
 * give the same answer for every KNOWN role. Unknown roles are asserted apart.
 */
const oldLearnerOnly = (role: string): boolean =>
  (ROLE_HIERARCHY[role] ?? 0) >= 80;
const oldSchoolWide = (role: string): boolean =>
  !TEACHER_BOUND_ROLES.has(role) && !oldLearnerOnly(role);

const KNOWN_ROLES = Object.values(APP_ROLES) as string[];
const UNKNOWN_ROLE = 'made_up_role';

describe('explicit role sets (replace the rank test, gate [37])', () => {
  it('LEARNER_ROLES is exactly the known roles with level >= 80', () => {
    const expected = KNOWN_ROLES.filter(oldLearnerOnly).sort();
    expect([...LEARNER_ROLES].sort()).toEqual(expected);
    expect([...LEARNER_ROLES].sort()).toEqual(
      [APP_ROLES.PARENT, APP_ROLES.STUDENT].sort(),
    );
  });

  it('SCHOOL_WIDE_STUDENT_READ_ROLES is known, not teacher-bound, not learner', () => {
    const expected = KNOWN_ROLES.filter(oldSchoolWide).sort();
    expect([...SCHOOL_WIDE_STUDENT_READ_ROLES].sort()).toEqual(expected);
  });

  it('the two sets are disjoint and contain only known roles', () => {
    const overlap = [...LEARNER_ROLES].filter((role) =>
      SCHOOL_WIDE_STUDENT_READ_ROLES.has(role),
    );
    const unknown = [
      ...LEARNER_ROLES,
      ...SCHOOL_WIDE_STUDENT_READ_ROLES,
    ].filter((role) => !KNOWN_ROLES.includes(role));
    expect(overlap).toEqual([]);
    expect(unknown).toEqual([]);
    expect(LEARNER_ROLES.size).toBeGreaterThan(0);
    expect(SCHOOL_WIDE_STUDENT_READ_ROLES.size).toBeGreaterThan(0);
  });

  describe.each(KNOWN_ROLES)('known role %s', (role) => {
    it('isLearnerOnly matches the old rank formula', () => {
      expect(isLearnerOnly([role])).toBe(oldLearnerOnly(role));
    });

    it('readerAuthorityIn matches the old school/teacher/none answer', () => {
      const oldAnswer = TEACHER_BOUND_ROLES.has(role)
        ? 'teacher'
        : oldSchoolWide(role)
          ? 'school'
          : 'none';
      expect(
        readerAuthorityIn(
          { authorizedRoleRows: [{ role, organization_id: null }] },
          null,
        ),
      ).toBe(oldAnswer);
    });
  });

  // Teacher-bound roles take the teacher path, which reads prisma and is unchanged.
  const NON_TEACHER_ROLES = KNOWN_ROLES.filter(
    (role) => !TEACHER_BOUND_ROLES.has(role),
  );

  describe.each(NON_TEACHER_ROLES)('non-teacher role %s', (role) => {
    it('student list scope matches the old school-wide decision', async () => {
      // No teacher row: the list scope never reads prisma here.
      const prisma = {} as Pick<PrismaService, 'staff'>;
      const scoped = await studentListScopeWhere(prisma, 't1', {
        userId: 'u1',
        authorizedRoleRows: [{ role, organization_id: null }],
      });
      const withoutRows = await studentListScopeWhere(prisma, 't1', {
        userId: 'u1',
        authorizedRoleRows: [],
      });
      const expected = oldSchoolWide(role) ? {} : withoutRows;
      expect(scoped).toEqual(expected);
    });
  });

  describe('unrecognised role strings fail closed', () => {
    it('is never learner-only', () => {
      expect(isLearnerOnly([UNKNOWN_ROLE])).toBe(false);
      expect(isLearnerOnly([APP_ROLES.STUDENT, UNKNOWN_ROLE])).toBe(false);
      expect(isLearnerOnly([])).toBe(false);
      expect(isLearnerOnly(undefined)).toBe(false);
    });

    it('is never school-wide on a student read', () => {
      expect(
        readerAuthorityIn(
          {
            authorizedRoleRows: [{ role: UNKNOWN_ROLE, organization_id: null }],
          },
          null,
        ),
      ).toBe('none');
      expect(
        readerAuthorityIn(
          {
            authorizedRoleRows: [{ role: UNKNOWN_ROLE, organization_id: 'o1' }],
          },
          'o1',
        ),
      ).toBe('none');
    });

    it('grants no tenant-wide student list scope even on a null-school row', async () => {
      const prisma = {} as Pick<PrismaService, 'staff'>;
      const scoped = await studentListScopeWhere(prisma, 't1', {
        userId: 'u1',
        authorizedRoleRows: [{ role: UNKNOWN_ROLE, organization_id: null }],
      });
      const withoutRows = await studentListScopeWhere(prisma, 't1', {
        userId: 'u1',
        authorizedRoleRows: [],
      });
      expect(scoped).toEqual(withoutRows);
      expect(scoped).not.toEqual({});
    });
  });
});
