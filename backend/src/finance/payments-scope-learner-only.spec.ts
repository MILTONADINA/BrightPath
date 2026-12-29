import { APP_ROLES } from '../auth/app-roles';
import { resolveAccessibleStudentIds } from './payments-scope.util';

/**
 * resolveAccessibleStudentIds: a parent/student-ONLY caller gets the set of
 * student ids it may see; every other caller (staff, unknown, empty) gets null
 * (no student restriction). Expected outcomes are explicit, not derived.
 */
const LEARNER_ONLY = [APP_ROLES.PARENT, APP_ROLES.STUDENT] as string[];
const ALL_ROLES = [...(Object.values(APP_ROLES) as string[]), 'made_up_role'];
const PROTOTYPE_NAMES = ['constructor', 'toString', '__proto__'];

describe('resolveAccessibleStudentIds learner-only gate (by role)', () => {
  const prisma = {
    students: {
      findMany: jest.fn().mockResolvedValue([{ id: 'own-student' }]),
    },
    guardians: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { student_guardians: [{ student_id: 'child-1' }] },
        ]),
    },
  };
  const resolve = (roles: string[]) =>
    resolveAccessibleStudentIds(prisma as never, 'user-1', 'tenant-1', roles);

  beforeEach(() => jest.clearAllMocks());

  describe.each(LEARNER_ONLY)('lone learner role %s', (role) => {
    it('returns own + linked children', async () => {
      await expect(resolve([role])).resolves.toEqual([
        'own-student',
        'child-1',
      ]);
    });
  });

  describe.each(ALL_ROLES.filter((role) => !LEARNER_ONLY.includes(role)))(
    'lone staff or unknown role %s',
    (role) => {
      it('returns null (no restriction)', async () => {
        await expect(resolve([role])).resolves.toBeNull();
        expect(prisma.students.findMany).not.toHaveBeenCalled();
      });
    },
  );

  it.each(PROTOTYPE_NAMES)(
    'treats prototype-named role %s as staff',
    async (role) => {
      await expect(resolve([role])).resolves.toBeNull();
    },
  );

  it('a parent plus a staff role is not learner-only', async () => {
    await expect(
      resolve([APP_ROLES.PARENT, APP_ROLES.TEACHER]),
    ).resolves.toBeNull();
  });

  it('a student plus an unknown role is not learner-only', async () => {
    await expect(
      resolve([APP_ROLES.STUDENT, 'made_up_role']),
    ).resolves.toBeNull();
  });

  it('two end-user roles together are learner-only', async () => {
    await expect(
      resolve([APP_ROLES.PARENT, APP_ROLES.STUDENT]),
    ).resolves.toEqual(['own-student', 'child-1']);
  });

  it('FR-009.a an empty role set is restricted like a learner', async () => {
    await expect(resolve([])).resolves.toEqual(['own-student', 'child-1']);
  });
});
