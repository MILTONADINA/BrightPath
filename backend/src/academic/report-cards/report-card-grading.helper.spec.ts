import { prismaStub } from '../../grades/prisma-stub.spec-helper';
import {
  loadReportCardGradeResolver,
  loadReportCardGradeResolvers,
} from './report-card-grading.helper';

/**
 * ADR-006 / CTO-GRADE-SCALE-SCOPE-001: a report card is lettered by its
 * learner's school scale, never a sibling school's.
 */
const TENANT = 'tenant-1';
const SYSTEMS = [
  {
    organization_id: 'org-a',
    grade_ranges: [
      { letter: 'A', minScore: 80 },
      { letter: 'B', minScore: 70 },
      { letter: 'F', minScore: 0 },
    ],
  },
  {
    organization_id: 'org-b',
    grade_ranges: [
      { letter: 'A', minScore: 90 },
      { letter: 'B', minScore: 80 },
      { letter: 'F', minScore: 0 },
    ],
  },
];

/** Answers a school-scoped findMany from SYSTEMS (one default per school). */
const findMany = jest.fn(
  async ({
    where,
  }: {
    where: {
      OR?: { organization_id: string | null }[];
      organization_id?: null;
    };
  }) => {
    const scopes = where.OR
      ? where.OR.map((clause) => clause.organization_id)
      : [where.organization_id ?? null];
    return SYSTEMS.filter((s) => scopes.includes(s.organization_id)).map(
      (s) => ({ grade_ranges: s.grade_ranges }),
    );
  },
);

describe('report cards are lettered by the learner school (ADR-006, CTO-GRADE-SCALE-SCOPE-001)', () => {
  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-001: a card is lettered by its learner school scale, not a sibling school scale', async () => {
    const prisma = await prismaStub({ grading_systems: { findMany } });

    const forA = await loadReportCardGradeResolver(prisma, TENANT, 'org-a');
    const forB = await loadReportCardGradeResolver(prisma, TENANT, 'org-b');

    expect(forA(85)).toBe('A');
    expect(forB(85)).toBe('B');
  });

  it('ADR-006: a bulk roster letters each card by its own learner school', async () => {
    const prisma = await prismaStub({ grading_systems: { findMany } });

    const letterFor = await loadReportCardGradeResolvers(prisma, TENANT, [
      { students: { organization_id: 'org-a' } },
      { students: { organization_id: 'org-b' } },
      { students: null },
    ]);

    expect(letterFor('org-a')(85)).toBe('A');
    expect(letterFor('org-b')(85)).toBe('B');
    // No school: tenant-wide systems only (none here), so the default ladder.
    expect(letterFor(null)(85)).toBe('B');
  });
});
