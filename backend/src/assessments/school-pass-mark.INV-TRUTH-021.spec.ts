import { Prisma } from '@prisma/client';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { getReadableStatistics } from './assessment-read.helper';
import {
  resolveAssessmentPassThreshold,
  resolveSchoolPassMark,
} from './assessment-pass-threshold.helper';
import { aggregateAssessmentStatistics } from '../grades/assessment-stats.util';
import { GradesReadsService } from '../grades/grades-reads.service';

// assessments-11 (CTO decision 2026-11-29 10:30): the school pass mark is
// grading_systems.passing_score of the tenant's system that is BOTH is_default
// and is_active; none, more than one, or a null score is "not configured".
// grading_systems carries organization_id (the school), so it is predicated.
// Never 50 percent. INV-TRUTH-021 / INV-TRUTH-040 / INV-TENANCY-013.
const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '33333333-3333-4333-8333-333333333333';
const SCHOOL = '44444444-4444-4444-8444-444444444444';
const OTHER_SCHOOL = '55555555-5555-4555-8555-555555555555';
const A = '22222222-2222-4222-8222-222222222222';

const system = (over: Row = {}): Row => ({
  tenant_id: TENANT,
  organization_id: null,
  is_default: true,
  is_active: true,
  passing_score: 50,
  min_score: 0,
  max_score: 100,
  ...over,
});

function db(systems: Row[]) {
  const findMany = jest.fn(
    async ({ where, take }: { where: Row; take?: number }) =>
      systems.filter((s) => matches(s, where)).slice(0, take),
  );
  return { findMany, prisma: asPrisma({ grading_systems: { findMany } }) };
}

describe('resolveSchoolPassMark', () => {
  it('reads the one default+active system and scales passing_score by min/max', async () => {
    const { prisma, findMany } = db([
      system({ max_score: 20, passing_score: 8 }),
    ]);
    await expect(resolveSchoolPassMark(prisma, TENANT)).resolves.toEqual({
      configured: true,
      percent: 40,
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          is_default: true,
          is_active: true,
        }),
      }),
    );
  });

  it.each([
    ['no system', []],
    ['an inactive default', [system({ is_active: false })]],
    ['a non-default system', [system({ is_default: false })]],
    ['a null passing_score', [system({ passing_score: null })]],
    ['a null scale', [system({ max_score: null })]],
    ['a score outside its scale', [system({ passing_score: 120 })]],
    [
      'two default+active systems',
      [system(), system({ organization_id: SCHOOL })],
    ],
    ["only another tenant's system", [system({ tenant_id: OTHER_TENANT })]],
  ])('is not configured with %s', async (_name, rows) => {
    const { prisma } = db(rows as Row[]);
    await expect(
      resolveSchoolPassMark(prisma, TENANT, SCHOOL),
    ).resolves.toEqual({
      configured: false,
    });
  });

  it('ignores a system that belongs to another school but uses the tenant-wide one', async () => {
    const { prisma } = db([
      system({ organization_id: OTHER_SCHOOL, passing_score: 90 }),
      system({ passing_score: 55 }),
    ]);
    await expect(
      resolveSchoolPassMark(prisma, TENANT, SCHOOL),
    ).resolves.toEqual({
      configured: true,
      percent: 55,
    });
  });
});

describe('resolveAssessmentPassThreshold', () => {
  it('prefers the assessment passing_marks and does not read the school system', async () => {
    const { prisma, findMany } = db([system()]);
    await expect(
      resolveAssessmentPassThreshold(prisma, TENANT, {
        passing_marks: 12,
        max_marks: 30,
        organization_id: SCHOOL,
      }),
    ).resolves.toEqual({ configured: true, marks: 12 });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('falls back to the school pass mark as a share of the assessment maximum', async () => {
    const { prisma } = db([system({ passing_score: 50 })]);
    await expect(
      resolveAssessmentPassThreshold(prisma, TENANT, {
        passing_marks: null,
        max_marks: 30,
        organization_id: SCHOOL,
      }),
    ).resolves.toEqual({ configured: true, marks: 15 });
  });

  it('is not configured when neither source exists (never 50 percent)', async () => {
    const { prisma } = db([]);
    await expect(
      resolveAssessmentPassThreshold(prisma, TENANT, {
        passing_marks: null,
        max_marks: 30,
      }),
    ).resolves.toEqual({ configured: false });
  });
});

describe('assessments-11: the three statistic sites use the school pass mark', () => {
  const school = [system({ passing_score: 40 })];

  it('getReadableStatistics counts passes against 40% of the maximum when passing_marks is null', async () => {
    const { prisma } = db(school);
    const $queryRaw = jest
      .fn()
      .mockResolvedValueOnce([
        {
          count: 4n,
          average: 50,
          highest: 90,
          lowest: 10,
          passed: 0n,
          passing_marks: null,
          max_marks: 50,
          organization_id: SCHOOL,
        },
      ])
      .mockResolvedValueOnce([{ passed: 3n }]);
    const result = await getReadableStatistics(
      Object.assign(prisma, { $queryRaw }),
      A,
      TENANT,
    );
    expect(result).toMatchObject({
      passed: 3,
      failed: 1,
      passRate: 75,
      passThreshold: 20,
      passThresholdConfigured: true,
    });
    const second = $queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(second.values).toEqual(expect.arrayContaining([TENANT, A, 20]));
  });

  it('aggregateAssessmentStatistics counts passes against the school pass mark', async () => {
    const { prisma } = db(school);
    const count = jest.fn().mockResolvedValue(1);
    const stats = await aggregateAssessmentStatistics(
      Object.assign(prisma, {
        grades: {
          aggregate: jest.fn().mockResolvedValue({
            _count: 2,
            _avg: { marks_obtained: 55 },
            _max: { marks_obtained: 90 },
            _min: { marks_obtained: 20 },
          }),
          count,
        },
      }),
      A,
      TENANT,
      () =>
        Promise.resolve({
          max_marks: 100,
          passing_marks: null,
          organization_id: SCHOOL,
        }),
    );
    expect(count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: TENANT,
        marks_obtained: { gte: 40 },
      }),
    });
    expect(stats).toMatchObject({ passRate: 50, passThreshold: 40 });
  });

  it('getGradeStatistics uses the school pass mark when passing_marks is null', async () => {
    const { prisma } = db(school);
    const findMany = jest
      .fn()
      .mockResolvedValueOnce(
        [80, 45, 30].map((marks) => ({
          id: `g${marks}`,
          marks_obtained: marks,
          max_marks: 100,
          assessments: {
            passing_marks: null,
            max_marks: 100,
            organization_id: SCHOOL,
          },
        })),
      )
      .mockResolvedValue([]);
    const svc = new GradesReadsService(
      Object.assign(prisma, { grades: { findMany } }),
    );
    const result = await svc.getGradeStatistics(TENANT, 'c', 's', A);
    expect(result).toMatchObject({
      passRate: 67,
      passThreshold: 40,
      passThresholdConfigured: true,
    });
  });

  it('with no school pass mark either, no pass statistic is reported', async () => {
    const { prisma } = db([]);
    const svc = new GradesReadsService(
      Object.assign(prisma, {
        grades: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              {
                id: 'g1',
                marks_obtained: 80,
                max_marks: 100,
                assessments: { passing_marks: null, max_marks: 100 },
              },
            ])
            .mockResolvedValue([]),
        },
      }),
    );
    const result = await svc.getGradeStatistics(TENANT, 'c', 's', A);
    expect(result).toMatchObject({
      passRate: null,
      passThreshold: null,
      passThresholdConfigured: false,
    });
  });
});
