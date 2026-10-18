import { BadRequestException } from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import {
  assertAssessmentHasNoGrades,
  deleteAssessmentWithoutGrades,
} from './assessment-delete-guard';

const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
const TENANT = '22222222-2222-4222-8222-222222222222';

function dbWith(gradeCount: number) {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const count = jest.fn().mockResolvedValue(gradeCount);
  const tx = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { id: ASSESSMENT, class_section_id: null, subject_id: null },
      ]),
    grades: { count },
    assessments: { updateMany },
  };
  const prisma = {
    $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
  };
  return { prisma, count, updateMany };
}

describe('assessment delete precondition (soft-delete read boundary)', () => {
  it('refuses to delete an assessment that has grades and tombstones nothing', async () => {
    const db = dbWith(3);

    await expect(
      deleteAssessmentWithoutGrades(
        db.prisma as never,
        ASSESSMENT,
        TENANT,
        () => new Error('not found'),
      ),
    ).rejects.toThrow(/Cannot delete assessment with 3 grade record/);
    expect(db.updateMany).not.toHaveBeenCalled();
  });

  it('reports not-found when the live parent row is absent or already tombstoned', async () => {
    const db = dbWith(0);
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const prisma = {
      $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    };
    const missing = new Error('not found');

    await expect(
      deleteAssessmentWithoutGrades(
        prisma as never,
        ASSESSMENT,
        TENANT,
        () => missing,
      ),
    ).rejects.toBe(missing);
    expect(db.updateMany).not.toHaveBeenCalled();
  });

  it('counts every grade for the assessment, including tombstoned ones', async () => {
    const db = dbWith(1);

    await expect(
      assertAssessmentHasNoGrades(
        { grades: { count: db.count } } as never,
        ASSESSMENT,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.count).toHaveBeenCalledWith({
      where: { assessment_id: ASSESSMENT, tenant_id: TENANT },
    });
  });

  it('tombstones a grade-free assessment', async () => {
    const db = dbWith(0);

    await expect(
      deleteAssessmentWithoutGrades(
        db.prisma as never,
        ASSESSMENT,
        TENANT,
        () => new Error('not found'),
      ),
    ).resolves.toEqual({ count: 1 });
    expect(db.updateMany).toHaveBeenCalledTimes(1);
  });

  it('locks only the live tenant-scoped row and tombstones only live rows', async () => {
    const db = dbWith(0);
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { id: ASSESSMENT, class_section_id: null, subject_id: null },
        ]),
      grades: { count: db.count },
      assessments: { updateMany: db.updateMany },
    };
    const prisma = {
      $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    };

    await deleteAssessmentWithoutGrades(
      prisma as never,
      ASSESSMENT,
      TENANT,
      () => new Error('not found'),
    );

    const lock = tx.$queryRaw.mock.calls[0][0] as {
      sql: string;
      values: unknown[];
    };
    const sql = lock.sql.replace(/\s+/g, ' ');
    expect(sql).toContain('tenant_id =');
    expect(sql).toContain('AND deleted_at IS NULL');
    expect(sql).toContain('FOR UPDATE');
    expect(lock.values).toEqual([ASSESSMENT, TENANT]);
    expect(db.updateMany).toHaveBeenCalledWith({
      where: { id: ASSESSMENT, tenant_id: TENANT, deleted_at: null },
      data: { deleted_at: expect.any(Date) },
    });
  });

  it('fails closed with a 503 naming the migration when deleted_at is not applied', async () => {
    const db = dbWith(0);
    const tx = {
      $queryRaw: jest
        .fn()
        .mockRejectedValue({ code: 'P2010', meta: { code: '42703' } }),
    };
    const prisma = {
      $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    };

    const result = deleteAssessmentWithoutGrades(
      prisma as never,
      ASSESSMENT,
      TENANT,
      () => new Error('not found'),
    );
    await expect(result).rejects.toBeInstanceOf(PendingMigrationException);
    await expect(result).rejects.toThrow(
      /20261018020000_assessment_soft_delete\.sql/,
    );
    expect(db.updateMany).not.toHaveBeenCalled();
  });

  it('does not launder an unrelated database fault into a pending migration', async () => {
    const fault = new Error('connection reset');
    const tx = { $queryRaw: jest.fn().mockRejectedValue(fault) };
    const prisma = {
      $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    };

    await expect(
      deleteAssessmentWithoutGrades(
        prisma as never,
        ASSESSMENT,
        TENANT,
        () => new Error('not found'),
      ),
    ).rejects.toBe(fault);
  });
});
