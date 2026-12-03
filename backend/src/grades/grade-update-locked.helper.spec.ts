import { updateGradeWithAssessmentLock } from './grade-update-locked.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';

jest.mock('./grades-assessment-write-lock.helper', () => ({
  assertAssessmentsAcceptGradeWrites: jest.fn().mockResolvedValue(new Map()),
}));

// grades-13 (INV-TENANCY-002): the lock-window compare-and-set must not write a
// grade that was soft-deleted between the caller's read and this write.
type Row = {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  marks_obtained: number;
  deleted_at: Date | null;
  verified_at: Date | null;
};

// Evaluates the where shapes the helper passes (equality and null checks), so
// the fake updates exactly the rows the database would match.
function matches(row: Row, where: Record<string, unknown>): boolean {
  const fields: Record<string, unknown> = {
    id: row.id,
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
    marks_obtained: row.marks_obtained,
    deleted_at: row.deleted_at,
    verified_at: row.verified_at,
  };
  return Object.entries(where).every(
    ([field, condition]) => (fields[field] ?? null) === condition,
  );
}

function fakePrisma(rows: Row[]) {
  const updateMany = jest.fn(
    async (args: {
      where: Record<string, unknown>;
      data: { marks_obtained?: number };
    }) => {
      const hit = rows.filter((row) => matches(row, args.where));
      for (const row of hit) {
        if (args.data.marks_obtained !== undefined) {
          row.marks_obtained = args.data.marks_obtained;
        }
      }
      return { count: hit.length };
    },
  );
  const tx = { grades: { updateMany } };
  return {
    prisma: {
      $transaction: async (fn: (t: typeof tx) => Promise<void>) => fn(tx),
    },
    updateMany,
  };
}

function row(overrides: Partial<Row>): Row {
  return {
    id: 'grade-1',
    tenant_id: 'tenant-1',
    organization_id: null,
    marks_obtained: 40,
    deleted_at: null,
    verified_at: null,
    ...overrides,
  };
}

const args = {
  id: 'grade-1',
  tenantId: 'tenant-1',
  assessmentId: 'assessment-1',
  data: { marks_obtained: 70 },
};

describe('updateGradeWithAssessmentLock (grades-13)', () => {
  it('refuses to write a grade soft-deleted between read and write with GRADE_LOCKED', async () => {
    const grade = row({ deleted_at: new Date('2026-11-01T00:00:00Z') });
    const { prisma } = fakePrisma([grade]);

    await expect(
      updateGradeWithAssessmentLock(prisma, args),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      updateGradeWithAssessmentLock(prisma, args),
    ).rejects.toMatchObject({
      code: ErrorCode.GRADE_LOCKED,
    });
    expect(grade.marks_obtained).toBe(40);
  });

  it('writes a live, unverified grade in the caller tenant (positive control)', async () => {
    const grade = row({});
    const { prisma, updateMany } = fakePrisma([grade]);

    await updateGradeWithAssessmentLock(prisma, args);

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'grade-1',
          tenant_id: 'tenant-1',
        }),
      }),
    );
    expect(grade.marks_obtained).toBe(70);
  });
});
