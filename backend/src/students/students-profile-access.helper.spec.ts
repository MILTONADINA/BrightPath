import {
  callerStudentScopeWhere,
  enforceParentChildAccess,
} from './students-profile-access.helper';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { studentReadRelationshipHolds } from '../common/guards/student-read-relationship';
import { asPrisma } from '../common/testing/in-memory-where';

jest.mock('../common/guards/parent-child.guard', () => ({
  validateParentChildAccess: jest.fn(),
}));
jest.mock('../common/guards/student-read-relationship', () => ({
  studentReadRelationshipHolds: jest.fn(),
}));

// FR-103 asks whether the student is the caller's own departed record.
const prisma = asPrisma({ students: { findFirst: async () => null } });
const student = { id: 'stu-1', organization_id: 's-1' };

beforeEach(() => jest.clearAllMocks());

describe('callerStudentScopeWhere', () => {
  it('no caller is an internal call: no school predicate', () => {
    expect(callerStudentScopeWhere()).toEqual({});
  });

  it('staff are confined to the schools of the rows that authorized the route', () => {
    expect(
      callerStudentScopeWhere({
        userId: 'u-1',
        roles: ['teacher'],
        organizationScope: { tenantWide: false, organizationIds: ['s-1'] },
      }),
    ).toEqual({ organization_id: { in: ['s-1'] } });
  });

  it('staff with no scope match nothing', () => {
    expect(
      callerStudentScopeWhere({ userId: 'u-1', roles: ['admin'] }),
    ).toEqual({ organization_id: { in: [] } });
  });

  it('learner-only callers get no school predicate (guardian/self link decides)', () => {
    expect(
      callerStudentScopeWhere({ userId: 'u-1', roles: ['parent'] }),
    ).toEqual({});
  });
});

describe('enforceParentChildAccess', () => {
  it.each([
    ['no caller', undefined, student],
    ['no student', { userId: 'u-1', roles: ['teacher'] }, null],
  ])('%s is skipped (true) with no lookup', async (_l, caller, row) => {
    await expect(
      enforceParentChildAccess(prisma, row, 't-1', caller),
    ).resolves.toBe(true);
    expect(validateParentChildAccess).not.toHaveBeenCalled();
  });

  it('a learner-only caller is decided by the guardian/self link alone', async () => {
    await expect(
      enforceParentChildAccess(prisma, student, 't-1', {
        userId: 'u-1',
        roles: ['parent'],
      }),
    ).resolves.toBe(true);
    expect(validateParentChildAccess).toHaveBeenCalledWith(
      prisma,
      'u-1',
      'stu-1',
      ['parent'],
      't-1',
    );
    expect(studentReadRelationshipHolds).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'staff additionally need the teaching relationship (%s)',
    async (holds) => {
      (studentReadRelationshipHolds as jest.Mock).mockResolvedValue(holds);
      const rows = [{ role: 'teacher', organization_id: 's-1' }];
      await expect(
        enforceParentChildAccess(prisma, student, 't-1', {
          userId: 'u-1',
          roles: ['teacher'],
          authorizedRoleRows: rows,
        }),
      ).resolves.toBe(holds);
      expect(studentReadRelationshipHolds).toHaveBeenCalledWith(
        prisma,
        { tenantId: 't-1', userId: 'u-1', authorizedRoleRows: rows },
        student,
      );
    },
  );

  it('a failed guardian check propagates and never reaches the relationship', async () => {
    (validateParentChildAccess as jest.Mock).mockRejectedValue(
      new Error('not your child'),
    );
    await expect(
      enforceParentChildAccess(prisma, student, 't-1', {
        userId: 'u-1',
        roles: ['parent'],
      }),
    ).rejects.toThrow('not your child');
    expect(studentReadRelationshipHolds).not.toHaveBeenCalled();
  });
});
