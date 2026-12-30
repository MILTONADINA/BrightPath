import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  assertCanRevokeDelegation,
  assertCanVerifyGrades,
  assertHeadsDepartment,
  createDelegationIdempotent,
} from './hod-headship';

/**
 * The BP-GRADE-APPROVE-001 grant read is stubbed as held here (these mocks do
 * not apply where-predicates); hod-grade-verify-capability.FR-002.spec.ts and
 * grade-review-target.FR-014.spec.ts exercise it against a predicate fake.
 */
jest.mock('./hod-grade-verify-capability.helper', () => ({
  ...jest.requireActual<object>('./hod-grade-verify-capability.helper'),
  requireGradeReviewSchools: jest.fn().mockResolvedValue(['held-school']),
}));
const T = 't1';
const DEPT = {
  id: 'd1',
  name: 'Math',
  organization_id: 's1',
  head_of_department_id: 'staff1',
};
const admin = [{ role: 'admin', organization_id: 's1' }];
const hod = [{ role: 'hod', organization_id: 's1' }];

function prismaWith(over: Record<string, unknown> = {}) {
  return {
    departments: { findFirst: jest.fn().mockResolvedValue(DEPT) },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff1' }) },
    grades: { findMany: jest.fn() },
    department_delegations: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    ...over,
  } as never;
}

describe('assertHeadsDepartment', () => {
  it('does nothing without a caller', async () => {
    await expect(
      assertHeadsDepartment(prismaWith(), 'd1', T, undefined, [], hod),
    ).resolves.toBeUndefined();
  });
  it('is not found for a department outside the tenant', async () => {
    const p = prismaWith({
      departments: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      assertHeadsDepartment(p, 'd1', T, 'u1', [], hod),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect((p as any).departments.findFirst.mock.calls[0][0].where).toEqual({
      id: 'd1',
      tenant_id: T,
    });
  });
  it('requires a route-authorizing role row covering the department school', async () => {
    await expect(
      assertHeadsDepartment(prismaWith(), 'd1', T, 'u1', [], undefined),
    ).rejects.toThrow('No route-authorizing role row covers this department');
    await expect(
      assertHeadsDepartment(prismaWith(), 'd1', T, 'u1', [], []),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      assertHeadsDepartment(
        prismaWith(),
        'd1',
        T,
        'u1',
        [],
        [{ role: 'hod', organization_id: 'other' }],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('a privileged role bypasses headship only inside its own school', async () => {
    const p = prismaWith();
    await expect(
      assertHeadsDepartment(p, 'd1', T, 'u1', [], admin),
    ).resolves.toBeUndefined();
    expect((p as any).staff.findFirst).not.toHaveBeenCalled();
    const mixed = [
      { role: 'admin', organization_id: 'other' },
      { role: 'hod', organization_id: 's1' },
    ];
    await expect(
      assertHeadsDepartment(
        prismaWith({
          staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff1' }) },
        }),
        'd1',
        T,
        'u1',
        [],
        mixed,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertHeadsDepartment(
        prismaWith({
          staff: { findFirst: jest.fn().mockResolvedValue({ id: 'someone' }) },
        }),
        'd1',
        T,
        'u1',
        [],
        mixed,
      ),
    ).rejects.toThrow('You do not head this department');
  });
  it('a plain HOD must be the head; a caller with no staff record is refused', async () => {
    await expect(
      assertHeadsDepartment(prismaWith(), 'd1', T, 'u1', [], hod),
    ).resolves.toBeUndefined();
    await expect(
      assertHeadsDepartment(
        prismaWith({ staff: { findFirst: jest.fn().mockResolvedValue(null) } }),
        'd1',
        T,
        'u1',
        [],
        hod,
      ),
    ).rejects.toThrow('You do not head this department');
    await expect(
      assertHeadsDepartment(
        prismaWith({
          staff: { findFirst: jest.fn().mockResolvedValue({ id: 'other' }) },
        }),
        'd1',
        T,
        'u1',
        [],
        hod,
      ),
    ).rejects.toThrow('You do not head this department');
  });
});

describe('assertCanVerifyGrades', () => {
  it('returns no departments without a caller or grades', async () => {
    await expect(
      assertCanVerifyGrades(prismaWith(), [], T, 'u1'),
    ).resolves.toEqual([]);
    await expect(
      assertCanVerifyGrades(prismaWith(), ['g1'], T, undefined),
    ).resolves.toEqual([]);
  });
  it('is not found when any grade is missing, scoped to the tenant and undeleted rows, ids de-duplicated', async () => {
    const p = prismaWith();
    (p as any).grades.findMany.mockResolvedValue([
      { id: 'g1', subjects: { department_id: 'd1' } },
    ]);
    await expect(
      assertCanVerifyGrades(p, ['g1', 'g1', 'g2'], T, 'u1', [], admin),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect((p as any).grades.findMany.mock.calls[0][0]).toMatchObject({
      where: { deleted_at: null, id: { in: ['g1', 'g2'] }, tenant_id: T },
      take: 2,
    });
  });
  it('answers a grade whose subject has no department exactly like a missing grade (no existence oracle)', async () => {
    const p = prismaWith();
    (p as any).grades.findMany.mockResolvedValue([
      { id: 'g1', subjects: { department_id: null } },
    ]);
    await expect(
      assertCanVerifyGrades(p, ['g1'], T, 'u1', [], admin),
    ).rejects.toThrow('One or more grades were not found');
    (p as any).grades.findMany.mockResolvedValue([
      { id: 'g1', subjects: { department_id: 'd1' } },
      { id: 'g2', subjects: { department_id: null } },
    ]);
    await expect(
      assertCanVerifyGrades(p, ['g1', 'g2'], T, 'u1', [], admin),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('createDelegationIdempotent', () => {
  const data = (over: Record<string, unknown> = {}) =>
    ({
      tenant_id: T,
      department_id: 'd1',
      delegate_id: 'x',
      permission_key: 'verify_grades',
      ...over,
    }) as never;

  it('rejects an inverted delegation window before touching the database', async () => {
    const p = prismaWith();
    await expect(
      createDelegationIdempotent(
        p,
        data({ start_date: '2026-02-01', end_date: '2026-01-01' }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect((p as any).department_delegations.findFirst).not.toHaveBeenCalled();
  });
  it('returns an existing active grant for the exact permission instead of creating another', async () => {
    const dupe = { id: 'dup' };
    const p = prismaWith({
      department_delegations: {
        findFirst: jest.fn().mockResolvedValue(dupe),
        create: jest.fn(),
      },
    });
    await expect(createDelegationIdempotent(p, data())).resolves.toBe(dupe);
    expect(
      (p as any).department_delegations.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      department_id: 'd1',
      delegate_id: 'x',
      permission_key: 'verify_grades',
      is_active: true,
    });
    expect((p as any).department_delegations.create).not.toHaveBeenCalled();
  });
  it('creates when none exists, including a delegation without a department (no dedup lookup)', async () => {
    const p = prismaWith();
    (p as any).department_delegations.create.mockResolvedValue({ id: 'new' });
    await expect(createDelegationIdempotent(p, data())).resolves.toEqual({
      id: 'new',
    });
    await expect(
      createDelegationIdempotent(p, data({ department_id: null })),
    ).resolves.toEqual({ id: 'new' });
    expect((p as any).department_delegations.findFirst).toHaveBeenCalledTimes(
      1,
    );
  });
  it('on a unique-index race returns the committed winner, else rethrows', async () => {
    const p = prismaWith();
    const err = { code: 'P2002' };
    (p as any).department_delegations.create.mockRejectedValue(err);
    (p as any).department_delegations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'winner' });
    await expect(createDelegationIdempotent(p, data())).resolves.toEqual({
      id: 'winner',
    });
    (p as any).department_delegations.findFirst.mockResolvedValue(null);
    await expect(createDelegationIdempotent(p, data())).rejects.toBe(err);
    (p as any).department_delegations.create.mockRejectedValue(
      new Error('boom'),
    );
    await expect(createDelegationIdempotent(p, data())).rejects.toThrow('boom');
    (p as any).department_delegations.create.mockRejectedValue(err);
    await expect(
      createDelegationIdempotent(p, data({ department_id: null })),
    ).rejects.toBe(err);
  });
});

describe('assertCanRevokeDelegation', () => {
  it('does nothing without a caller', async () => {
    await expect(
      assertCanRevokeDelegation(
        prismaWith(),
        { delegator_id: 'u1', department_id: 'd1' },
        T,
        undefined,
      ),
    ).resolves.toBeUndefined();
  });
  it('a department-less delegation is revocable only by its tenant-wide delegator', async () => {
    const wide = [{ role: 'admin', organization_id: null }];
    await expect(
      assertCanRevokeDelegation(
        prismaWith(),
        { delegator_id: 'u1', department_id: null },
        T,
        'u1',
        [],
        wide,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertCanRevokeDelegation(
        prismaWith(),
        { delegator_id: 'other', department_id: null },
        T,
        'u1',
        [],
        wide,
      ),
    ).rejects.toThrow('You cannot revoke this delegation');
    await expect(
      assertCanRevokeDelegation(
        prismaWith(),
        { delegator_id: 'u1', department_id: null },
        T,
        'u1',
        [],
        admin,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('the delegator may revoke inside a covered department; others must head it', async () => {
    await expect(
      assertCanRevokeDelegation(
        prismaWith(),
        { delegator_id: 'u1', department_id: 'd1' },
        T,
        'u1',
        [],
        hod,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertCanRevokeDelegation(
        prismaWith(),
        { delegator_id: 'other', department_id: 'd1' },
        T,
        'u1',
        [],
        hod,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertCanRevokeDelegation(
        prismaWith({
          staff: { findFirst: jest.fn().mockResolvedValue({ id: 'other' }) },
        }),
        { delegator_id: 'other', department_id: 'd1' },
        T,
        'u1',
        [],
        hod,
      ),
    ).rejects.toThrow('You do not head this department');
  });
  it('even the delegator must first cover the department school', async () => {
    await expect(
      assertCanRevokeDelegation(
        prismaWith(),
        { delegator_id: 'u1', department_id: 'd1' },
        T,
        'u1',
        [],
        [{ role: 'hod', organization_id: 'other' }],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      assertCanRevokeDelegation(
        prismaWith(),
        { delegator_id: 'u1', department_id: 'd1' },
        T,
        'u1',
        [],
        [],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
