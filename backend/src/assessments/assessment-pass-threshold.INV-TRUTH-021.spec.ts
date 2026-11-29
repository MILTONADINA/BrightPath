import { Prisma } from '@prisma/client';
import { getReadableStatistics } from './assessment-read.helper';
import { resolvePassThreshold } from './assessment-pass-threshold.helper';
import { aggregateAssessmentStatistics } from '../grades/assessment-stats.util';
import { GradesReadsService } from '../grades/grades-reads.service';

// assessments-11 (CTO decision 2026-11-29): the pass threshold is the
// assessment's own passing_marks; where it is null NO pass/fail statistic is
// reported (never an invented 50%). INV-TRUTH-021 / INV-TRUTH-040.
const TENANT = '11111111-1111-4111-8111-111111111111';
const A = '22222222-2222-4222-8222-222222222222';

// No school pass mark configured: the second tier of the threshold is empty.
const NO_SCHOOL_SYSTEM = { findMany: jest.fn().mockResolvedValue([]) };

const NOT_CONFIGURED = {
  passed: null,
  failed: null,
  passRate: null,
  failRate: null,
  passThreshold: null,
  passThresholdConfigured: false,
};

describe('resolvePassThreshold', () => {
  it('uses the stored passing marks and treats null/negative as not configured', () => {
    expect(resolvePassThreshold(new Prisma.Decimal('40.50'))).toEqual({
      configured: true,
      marks: 40.5,
    });
    expect(resolvePassThreshold('0')).toEqual({ configured: true, marks: 0 });
    expect(resolvePassThreshold(null)).toEqual({ configured: false });
    expect(resolvePassThreshold(undefined)).toEqual({ configured: false });
    expect(resolvePassThreshold(-1)).toEqual({ configured: false });
  });
});

describe('assessments-11: getReadableStatistics', () => {
  it('counts a pass against the assessment passing_marks, not 50% of the maximum', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([
      {
        count: 4n,
        average: 50,
        highest: 90,
        lowest: 10,
        passed: 3n,
        passing_marks: 40,
      },
    ]);
    const result = await getReadableStatistics(
      { $queryRaw, grading_systems: NO_SCHOOL_SYSTEM } as never,
      A,
      TENANT,
    );
    expect(result).toMatchObject({
      count: 4,
      passed: 3,
      failed: 1,
      passRate: 75,
      failRate: 25,
      passThreshold: 40,
      passThresholdConfigured: true,
    });
    const sent = ($queryRaw.mock.calls[0][0] as Prisma.Sql).sql;
    expect(sent).toContain('passing_marks');
    expect(sent).not.toContain('0.5');
    // The threshold row is read with the tenant predicate (Prisma bypasses RLS).
    expect(($queryRaw.mock.calls[0][0] as Prisma.Sql).values).toEqual(
      expect.arrayContaining([TENANT, A]),
    );
  });

  it('reports no pass/fail statistic when passing_marks is null', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([
      {
        count: 4n,
        average: 50,
        highest: 90,
        lowest: 10,
        passed: 0n,
        passing_marks: null,
      },
    ]);
    const result = await getReadableStatistics(
      { $queryRaw, grading_systems: NO_SCHOOL_SYSTEM } as never,
      A,
      TENANT,
    );
    expect(result).toEqual({
      count: 4,
      average: 50,
      highest: 90,
      lowest: 10,
      ...NOT_CONFIGURED,
    });
  });

  it('reports not configured even when there are no grades yet', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([
      {
        count: 0n,
        average: null,
        highest: null,
        lowest: null,
        passed: 0n,
        passing_marks: null,
      },
    ]);
    const result = await getReadableStatistics(
      { $queryRaw, grading_systems: NO_SCHOOL_SYSTEM } as never,
      A,
      TENANT,
    );
    expect(result).toMatchObject({ count: 0, ...NOT_CONFIGURED });
  });
});

describe('assessments-11: aggregateAssessmentStatistics (assessment detail)', () => {
  function prisma(count: number, pass: number) {
    return {
      grading_systems: NO_SCHOOL_SYSTEM,
      grades: {
        aggregate: jest.fn().mockResolvedValue({
          _count: count,
          _avg: { marks_obtained: 55 },
          _max: { marks_obtained: 90 },
          _min: { marks_obtained: 20 },
        }),
        count: jest.fn().mockResolvedValue(pass),
      },
    };
  }

  it('compares marks against passing_marks', async () => {
    const p = prisma(2, 1);
    const stats = await aggregateAssessmentStatistics(
      p as never,
      A,
      TENANT,
      () =>
        Promise.resolve({
          max_marks: 100,
          passing_marks: new Prisma.Decimal(60),
        }),
    );
    expect(p.grades.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: TENANT,
        marks_obtained: { gte: 60 },
      }),
    });
    expect(stats).toMatchObject({
      passRate: 50,
      passThreshold: 60,
      passThresholdConfigured: true,
    });
  });

  it('reports no pass rate when passing_marks is null and issues no pass count', async () => {
    const p = prisma(2, 1);
    const stats = await aggregateAssessmentStatistics(
      p as never,
      A,
      TENANT,
      () => Promise.resolve({ max_marks: 100, passing_marks: null }),
    );
    expect(p.grades.count).not.toHaveBeenCalled();
    expect(stats).toMatchObject({ count: 2, passRate: null });
    expect(stats).toMatchObject({
      passThreshold: null,
      passThresholdConfigured: false,
    });
  });
});

describe('assessments-11: GradesReadsService.getGradeStatistics', () => {
  function service(rows: unknown[]) {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce(rows)
      .mockResolvedValue([]);
    return {
      findMany,
      svc: new GradesReadsService({
        grades: { findMany },
        grading_systems: NO_SCHOOL_SYSTEM,
      } as never),
    };
  }
  const row = (marks: number, passing: string | null) => ({
    id: `g${marks}`,
    marks_obtained: marks,
    max_marks: 100,
    assessments: { passing_marks: passing },
  });

  it('uses passing_marks, so 45/100 passes a 40 threshold', async () => {
    const { svc } = service([row(80, '40'), row(45, '40'), row(30, '40')]);
    const result = await svc.getGradeStatistics(TENANT, 'c', 's', A);
    expect(result).toMatchObject({
      count: 3,
      passRate: 67,
      passThreshold: 40,
      passThresholdConfigured: true,
    });
  });

  it('reports no pass rate when passing_marks is null', async () => {
    const { svc } = service([row(80, null), row(30, null)]);
    const result = await svc.getGradeStatistics(TENANT, 'c', 's', A);
    expect(result).toMatchObject({
      count: 2,
      average: 55,
      passRate: null,
      passThreshold: null,
      passThresholdConfigured: false,
    });
  });
});
