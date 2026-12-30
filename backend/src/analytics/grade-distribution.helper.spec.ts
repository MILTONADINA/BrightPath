import { withGradingSystemsFindMany } from '../grades/grading-systems-findmany.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { computeGradeDistribution } from './grade-distribution.helper';

/**
 * The chart re-implemented percentage→letter inside its SQL CASE with
 * DIFFERENT boundaries (`>= 80 THEN 'A'` against the canonical `>= 90`) and
 * with no reference to the tenant's configured `grade_ranges`. NULL
 * letter_grade rows are routine — the teacher save DTO makes `grade` optional,
 * so the highest-frequency write path leaves it unset — so the divergent
 * fallback really was exercised, and a school on an A>=80 scale saw one
 * distribution here and another on its transcripts.
 */
describe('computeGradeDistribution', () => {
  const TENANT = 'tenant-1';

  const prismaWith = (rows: unknown[], ranges: unknown = null) => {
    const $queryRaw = jest.fn().mockResolvedValue(rows);
    return {
      prisma: {
        $queryRaw,
        grading_systems: withGradingSystemsFindMany({
          findFirst: jest
            .fn()
            .mockResolvedValue(ranges ? { grade_ranges: ranges } : null),
        }),
      } as unknown as PrismaService,
      $queryRaw,
    };
  };

  it('uses a STORED letter verbatim', async () => {
    const { prisma } = prismaWith([
      { letter: 'B+', pct_bucket: null, count: 3 },
    ]);
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([
      { grade: 'B+', count: 3 },
    ]);
  });

  it('REGRESSION: letters a percentage bucket with the CANONICAL ladder', async () => {
    // 85% is 'A' on the old SQL ladder (>=80) and 'B' on the canonical one.
    const { prisma } = prismaWith([{ letter: null, pct_bucket: 85, count: 4 }]);
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([
      { grade: 'B', count: 4 },
    ]);
  });

  it("REGRESSION: honours the TENANT's configured bands", async () => {
    const { prisma } = prismaWith(
      [{ letter: null, pct_bucket: 85, count: 4 }],
      [
        { grade: 'A', min: 80 },
        { grade: 'B', min: 70 },
        { grade: 'C', min: 0 },
      ],
    );
    // On this tenant's own scale 85% IS an A — the chart used to be right by
    // accident for exactly this scale and wrong for the default one.
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([
      { grade: 'A', count: 4 },
    ]);
  });

  it('merges stored letters and derived letters into one bucket', async () => {
    const { prisma } = prismaWith([
      { letter: 'B', pct_bucket: null, count: 2 },
      { letter: null, pct_bucket: 85, count: 3 },
    ]);
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([
      { grade: 'B', count: 5 },
    ]);
  });

  it('binds the tenant and the optional filters', async () => {
    const { prisma, $queryRaw } = prismaWith([]);
    await computeGradeDistribution(prisma, TENANT, {
      subjectId: 's1',
      classId: 'c1',
    });
    const sql = $queryRaw.mock.calls[0][0];
    const text = sql.strings.join('?');
    expect(text).toContain('FROM grades');
    expect(text).toContain('deleted_at IS NULL');
    // Tenant scoping is the ONLY isolation on the backend Prisma path.
    expect(sql.values).toContain(TENANT);
    expect(sql.values).toContain('s1');
    expect(sql.values).toContain('c1');
  });

  it('adds no filter predicate when none is supplied', async () => {
    const { prisma, $queryRaw } = prismaWith([]);
    await computeGradeDistribution(prisma, TENANT);
    expect($queryRaw.mock.calls[0][0].values).toEqual([TENANT]);
  });

  it('degrades a missing count to 0 rather than NaN', async () => {
    const { prisma } = prismaWith([{ letter: 'B', pct_bucket: null }]);
    const out = await computeGradeDistribution(prisma, TENANT);
    expect(out).toEqual([{ grade: 'B', count: 0 }]);
    expect(Number.isNaN(out[0].count)).toBe(false);
  });

  it('is empty for no rows', async () => {
    const { prisma } = prismaWith([]);
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([]);
  });

  /**
   * The percentage is grouped EXACTLY. An earlier version floored it to a whole
   * percent, asserting in a comment that "grade bands are defined with integer
   * bounds" — which nothing enforces (the band DTOs validate @IsNumber with no
   * @IsInt, and grades.percentage is Decimal(5,2)). A band bound of 79.5 put
   * every 79.6 into the band BELOW, so this chart disagreed with the student's
   * own stats page about the same grade.
   */
  it('REGRESSION: a fractional band bound is honoured, not floored past', async () => {
    const { prisma } = prismaWith(
      [{ letter: null, pct_bucket: '79.60', count: 1 }],
      [
        { grade: 'A', min: 79.5 },
        { grade: 'B', min: 0 },
      ],
    );
    // floor(79.60) = 79, which is BELOW the 79.5 bound and would have said 'B'.
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([
      { grade: 'A', count: 1 },
    ]);
  });

  it('accepts the Decimal-as-STRING the driver actually returns', async () => {
    const { prisma } = prismaWith([
      { letter: null, pct_bucket: '85.00', count: 2 },
    ]);
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([
      { grade: 'B', count: 2 },
    ]);
  });

  it('does not floor in SQL any more', async () => {
    const { prisma, $queryRaw } = prismaWith([]);
    await computeGradeDistribution(prisma, TENANT);
    expect($queryRaw.mock.calls[0][0].strings.join('?')).not.toContain(
      'floor(',
    );
  });

  /**
   * SQL upper-cases the STORED letter but the computed branch returned the
   * tenant's band label verbatim, so bands like `Pass`/`Fail` produced `PASS`
   * from lettered rows and `Pass` from un-lettered ones — two bars for one
   * band, the count split between them, and neither matching GRADE_ORDER.
   */
  it('REGRESSION: a mixed-case band is ONE bucket, not two', async () => {
    const { prisma } = prismaWith(
      [
        // Stored letter, already upper-cased by the SQL.
        { letter: 'PASS', pct_bucket: null, count: 2 },
        // Un-lettered row, computed from the tenant's own band label.
        { letter: null, pct_bucket: '75.00', count: 3 },
      ],
      [
        { grade: 'Pass', min: 50 },
        { grade: 'Fail', min: 0 },
      ],
    );
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([
      { grade: 'PASS', count: 5 },
    ]);
  });

  it('trims a band label with stray whitespace', async () => {
    const { prisma } = prismaWith(
      [{ letter: null, pct_bucket: '75.00', count: 1 }],
      [{ grade: '  Pass  ', min: 50 }],
    );
    expect(await computeGradeDistribution(prisma, TENANT)).toEqual([
      { grade: 'PASS', count: 1 },
    ]);
  });
});
