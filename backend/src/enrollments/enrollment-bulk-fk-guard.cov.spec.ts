import { NotFoundException } from '@nestjs/common';
import { lockAndAssertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';

const TENANT = 'ten-1';
const found = (ids: string[]) => ({
  findMany: jest.fn().mockResolvedValue(ids.map((id) => ({ id }))),
});

describe('lockAndAssertBulkEnrollmentTargetsInTenant', () => {
  const env = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = env;
  });

  it('fails closed outside tests when the transaction cannot lock rows', async () => {
    process.env.NODE_ENV = 'production';
    await expect(
      lockAndAssertBulkEnrollmentTargetsInTenant({} as never, TENANT, {
        studentIds: ['s1'],
      } as never),
    ).rejects.toThrow('does not support row locking');
  });

  it('in tests, a partial double without the guard tables is accepted without checks', async () => {
    await expect(
      lockAndAssertBulkEnrollmentTargetsInTenant({} as never, TENANT, {
        studentIds: ['s1'],
      } as never),
    ).resolves.toBeUndefined();
  });

  it('refuses when a locked student or section is missing from the tenant', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValueOnce([{ id: 's1' }]) };
    await expect(
      lockAndAssertBulkEnrollmentTargetsInTenant(tx as never, TENANT, {
        studentIds: ['s1', 's2'],
      } as never),
    ).rejects.toThrow(new NotFoundException('Target student not found'));
    const tx2 = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 's1' }])
        .mockResolvedValueOnce([]),
    };
    await expect(
      lockAndAssertBulkEnrollmentTargetsInTenant(tx2 as never, TENANT, {
        studentIds: ['s1'],
        classSectionIds: ['c1'],
      } as never),
    ).rejects.toThrow(new NotFoundException('Target class section not found'));
  });

  it('locks in sorted unique order and then verifies the targets inside the tenant', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'a' }, { id: 'b' }])
        .mockResolvedValueOnce([{ id: 'c1' }]),
      students: found(['a', 'b']),
      class_sections: found(['c1']),
      grade_levels: found([]),
      academic_years: found([]),
    };
    await lockAndAssertBulkEnrollmentTargetsInTenant(tx as never, TENANT, {
      studentIds: ['b', 'a', 'b'],
      classSectionIds: ['c1', 'c1'],
    } as never);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    const studentSql = tx.$queryRaw.mock.calls[0][0] as { values: unknown[] };
    expect(studentSql.values).toEqual([TENANT, 'a', 'b']);
    expect(tx.students.findMany.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ tenant_id: TENANT }),
    );
  });

  it('skips the locking queries entirely when no ids are given', async () => {
    const tx = {
      $queryRaw: jest.fn(),
      students: found([]),
      class_sections: found([]),
      grade_levels: found([]),
      academic_years: found([]),
    };
    await lockAndAssertBulkEnrollmentTargetsInTenant(
      tx as never,
      TENANT,
      {} as never,
    );
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });
});
