import { gradeReadScopeWhere } from './grades-read-authorization.helper';
import {
  grade,
  makeDb,
  matches,
  T1,
} from './grades-convergence-fixture.spec-helper';

// INV-TENANCY-013: a guardian or self caller is decided by that relationship,
// never by an unscoped branch; a caller holding a staff row and a learner row
// must not gain an OR branch that matches every tenant grade.

describe('grades-read-authorization.helper.ts:307 staff+learner caller gets an unscoped branch', () => {
  const roleRows = (roles: string[]): Record<string, unknown>[] =>
    roles.map((role) => ({
      user_id: 'u1',
      tenant_id: T1,
      role,
      organization_id: 'o-a',
    }));

  it('does not match a grade outside the teacher scope for a teacher who also holds a parent row', async () => {
    const { prisma } = makeDb({ user_roles: roleRows(['teacher', 'parent']) });
    const where = await gradeReadScopeWhere(prisma, T1, {
      userId: 'u1',
      roles: ['teacher', 'parent'],
    });
    const other = grade({ id: 'g-other', class_section_id: 'c-other' });
    expect(matches(other, where)).toBe(false);
  });

  it('control: a teacher with no learner row does not match that grade', async () => {
    const { prisma } = makeDb({ user_roles: roleRows(['teacher']) });
    const where = await gradeReadScopeWhere(prisma, T1, {
      userId: 'u1',
      roles: ['teacher'],
    });
    const other = grade({ id: 'g-other', class_section_id: 'c-other' });
    expect(matches(other, where)).toBe(false);
  });

  it('control: a parent still reads the grades of a linked child', async () => {
    const { prisma } = makeDb({
      user_roles: roleRows(['parent']),
      guardians: [{ id: 'gd1', tenant_id: T1, user_id: 'u1' }],
      student_guardians: [
        { id: 'sg1', tenant_id: T1, student_id: 's1', guardian_id: 'gd1' },
      ],
    });
    const where = await gradeReadScopeWhere(prisma, T1, {
      userId: 'u1',
      roles: ['parent'],
    });
    expect(matches(grade({ id: 'g-child', student_id: 's1' }), where)).toBe(
      true,
    );
    expect(matches(grade({ id: 'g-other', student_id: 's2' }), where)).toBe(
      false,
    );
  });

  it('control: a student still reads their own grades and not another student', async () => {
    const { prisma } = makeDb({
      user_roles: roleRows(['student']),
      students: [
        { id: 's1', tenant_id: T1, profile_id: 'u1', deleted_at: null },
      ],
    });
    const where = await gradeReadScopeWhere(prisma, T1, {
      userId: 'u1',
      roles: ['student'],
    });
    expect(matches(grade({ id: 'g-own', student_id: 's1' }), where)).toBe(true);
    expect(matches(grade({ id: 'g-other', student_id: 's2' }), where)).toBe(
      false,
    );
  });
});
