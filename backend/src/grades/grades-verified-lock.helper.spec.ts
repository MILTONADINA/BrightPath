import { Prisma } from '@prisma/client';
import { assertNoVerifiedGradeInBatch } from './grades-verified-lock.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';

jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn().mockResolvedValue(new Map()),
}));

type Row = {
  id: string;
  tenant_id: string;
  student_id: string;
  subject_id: string;
  assessment_id: string;
  term_id: string;
  deleted_at: Date | null;
  verified_at: Date | null;
  withdrawn_at: Date | null;
};

const KEY = {
  student_id: 'student-1',
  subject_id: 'subject-1',
  assessment_id: 'assessment-1',
  term_id: 'term-1',
};

// Minimal evaluator for the Prisma where shapes used by the helper (AND, OR,
// equality to null, and { not: null }). It makes the fake reflect the rows the
// database would match, so a query that skips withdrawn rows is caught.
function matches(row: Row, where: Record<string, unknown>): boolean {
  const { AND, OR, ...fields } = where as {
    AND?: Record<string, unknown>[];
    OR?: Record<string, unknown>[];
  } & Record<string, unknown>;
  if (AND && !AND.every((w) => matches(row, w))) return false;
  if (OR && !OR.some((w) => matches(row, w))) return false;
  return Object.entries(fields).every(([field, condition]) => {
    const value = (row as unknown as Record<string, unknown>)[field] ?? null;
    if (condition && typeof condition === 'object' && 'not' in condition) {
      const expected = (condition as { not: unknown }).not;
      return expected === null ? value !== null : value !== expected;
    }
    return value === condition;
  });
}

function fakeTx(rows: Row[]) {
  const findFirst = jest.fn(
    async (args: { where: Record<string, unknown> }) =>
      rows.find((row) => matches(row, args.where)) ?? null,
  );
  return {
    tx: { grades: { findFirst } } as unknown as Prisma.TransactionClient,
    findFirst,
  };
}

function row(overrides: Partial<Row>): Row {
  return {
    id: 'grade-1',
    tenant_id: 'tenant-1',
    ...KEY,
    deleted_at: null,
    verified_at: null,
    withdrawn_at: null,
    ...overrides,
  };
}

describe('assertNoVerifiedGradeInBatch', () => {
  const tenantId = 'tenant-1';

  it('refuses a withdrawn grade in the batch with GRADE_LOCKED before any write', async () => {
    const withdrawnAt = new Date('2026-11-01T00:00:00Z');
    const { tx } = fakeTx([
      row({
        id: 'grade-withdrawn',
        deleted_at: withdrawnAt,
        withdrawn_at: withdrawnAt,
      }),
    ]);

    const error = await assertNoVerifiedGradeInBatch(tx, [KEY], tenantId).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(DomainException);
    expect(error).toMatchObject({
      code: ErrorCode.GRADE_LOCKED,
      details: { gradeId: 'grade-withdrawn' },
    });
    expect((error as Error).message).toMatch(/withdrawn grade/);
  });

  it('still refuses a live verified grade with the verified message', async () => {
    const { tx } = fakeTx([
      row({ id: 'grade-verified', verified_at: new Date() }),
    ]);

    await expect(
      assertNoVerifiedGradeInBatch(tx, [KEY], tenantId),
    ).rejects.toMatchObject({
      code: ErrorCode.GRADE_LOCKED,
      details: { gradeId: 'grade-verified' },
    });
  });

  it('lets an unverified live grade and an ordinary soft-deleted tombstone through', async () => {
    const { tx, findFirst } = fakeTx([
      row({ id: 'grade-live' }),
      row({ id: 'grade-tombstone', deleted_at: new Date() }),
    ]);

    await expect(
      assertNoVerifiedGradeInBatch(tx, [KEY], tenantId),
    ).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it('resolves without querying when the batch is empty', async () => {
    const { tx, findFirst } = fakeTx([]);

    await expect(
      assertNoVerifiedGradeInBatch(tx, [], tenantId),
    ).resolves.toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('ignores a withdrawn grade owned by another tenant with the same natural key', async () => {
    const withdrawnAt = new Date('2026-11-01T00:00:00Z');
    const { tx, findFirst } = fakeTx([
      row({
        id: 'grade-other-tenant',
        tenant_id: 'tenant-2',
        deleted_at: withdrawnAt,
        withdrawn_at: withdrawnAt,
      }),
    ]);

    await expect(
      assertNoVerifiedGradeInBatch(tx, [KEY], tenantId),
    ).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(findFirst.mock.calls[0][0].where)).toContain(
      `"tenant_id":"${tenantId}"`,
    );
  });

  it('ignores a verified grade owned by another tenant with the same natural key', async () => {
    const { tx } = fakeTx([
      row({
        id: 'grade-other-tenant',
        tenant_id: 'tenant-2',
        verified_at: new Date(),
      }),
    ]);

    await expect(
      assertNoVerifiedGradeInBatch(tx, [KEY], tenantId),
    ).resolves.toBeUndefined();
  });
});
