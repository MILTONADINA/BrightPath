import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { computeGradeDistribution } from './grade-distribution.helper';

/**
 * ADR-006 / CTO-GRADE-SCALE-SCOPE-001: a read that spans several schools loads
 * one scale per school, and each grade is banded by its own school's scale.
 */
describe('computeGradeDistribution — each grade banded by its own school (ADR-006)', () => {
  const TENANT = 'tenant-1';

  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-001: two schools -> two scale reads, each grade banded by its own', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([
      { letter: null, pct_bucket: 85, organization_id: 'org-a', count: 2 },
      { letter: null, pct_bucket: 85, organization_id: 'org-b', count: 3 },
    ]);
    const findMany = jest.fn(
      async ({
        where,
      }: {
        where: { OR?: { organization_id: string | null }[] };
      }) => {
        const school = where.OR?.[1]?.organization_id ?? null;
        return school === 'org-a'
          ? [
              {
                grade_ranges: [
                  { letter: 'A', minScore: 80 },
                  { letter: 'C', minScore: 0 },
                ],
              },
            ]
          : [
              {
                grade_ranges: [
                  { letter: 'A', minScore: 90 },
                  { letter: 'B', minScore: 0 },
                ],
              },
            ];
      },
    );
    const prisma = await prismaStub({
      $queryRaw,
      grading_systems: { findMany },
    });

    const rows = await computeGradeDistribution(prisma, TENANT);

    // org-a: 85 >= 80 is an A; org-b: 85 < 90 is a B.
    expect(rows).toEqual([
      { grade: 'A', count: 2 },
      { grade: 'B', count: 3 },
    ]);
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});
