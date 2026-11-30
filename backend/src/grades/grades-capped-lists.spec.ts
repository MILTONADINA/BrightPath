import { withGradingSystemsFindMany } from './grading-systems-findmany.spec-helper';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import { getReadableAssessmentGrades } from './grades-assessment-result-read.helper';
import { GradesCrudService } from './grades-crud.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-TRUTH-004 / INV-TRUTH-022: capped grades lists return the keyset
 * envelope, never a silently truncated bare array.
 */
type Row = Record<string, unknown> & { id: string };
type Page<T> = {
  data: T[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
};

// Rows are seeded already in the order the service asks for; the fake honours
// cursor/skip/take like Prisma and counts the whole table.
function table(rows: Row[]) {
  return {
    findMany: jest.fn(
      async (
        a: { take?: number; skip?: number; cursor?: { id: string } } = {},
      ) => {
        let start = 0;
        if (a.cursor) {
          const at = rows.findIndex((r) => r.id === a.cursor?.id);
          if (at < 0) throw new Error('cursor row missing');
          start = at + (a.skip ?? 0);
        }
        return rows.slice(
          start,
          a.take === undefined ? undefined : start + a.take,
        );
      },
    ),
    count: jest.fn(async () => rows.length),
  };
}

async function walk<T>(
  fetch: (after?: string) => Promise<Page<T>>,
): Promise<{ rows: T[]; total: number; pages: number }> {
  const rows: T[] = [];
  let after: string | undefined;
  for (let pages = 1; pages < 50; pages++) {
    const p = await fetch(after);
    rows.push(...p.data);
    if (!p.meta.hasMore) return { rows, total: p.meta.total, pages };
    after = p.meta.nextCursor ?? undefined;
  }
  throw new Error('pagination did not terminate');
}

const ids = (n: number, over: Partial<Row> = {}): Row[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `r${String(i).padStart(4, '0')}`,
    ...over,
  }));
const asPrisma = (p: object) => p as unknown as PrismaService;

describe('capped grades lists return a complete, signalled envelope', () => {
  it('enrollments: 1001 rows are reachable and total is exact', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn(async () => ({ tenant_id: 't1' })) },
      // FR-002: rows are mapped under the tenant's configured scale (none here).
      grading_systems: withGradingSystemsFindMany({
        findFirst: jest.fn(async () => null),
      }),
      students: { findMany: jest.fn(async () => []) },
      student_course_enrollments: table(
        ids(1001, {
          student_id: 's1',
          course_id: 'c1',
          enrollment_date: new Date(0),
          courses: null,
        }),
      ),
    };
    const svc = new GradesEnrollmentsService(asPrisma(prisma));
    const out = await walk((after) =>
      svc.listEnrollments('u1', 's1', undefined, undefined, { after }),
    );
    expect(out.rows).toHaveLength(1001);
    expect(out.total).toBe(1001);
    expect(out.pages).toBe(11);
    const first = await svc.listEnrollments('u1', 's1');
    expect(first.data).toHaveLength(100);
    expect(first.meta).toMatchObject({
      total: 1001,
      limit: 100,
      hasMore: true,
    });
  });

  it('assessments: 101 rows need a second page and total is exact', async () => {
    const prisma = { assessments: table(ids(101, { tenant_id: 't1' })) };
    const svc = new GradesAssessmentsService(
      asPrisma(prisma),
      null as unknown as GradesCrudService,
    );
    const out = await walk((after) =>
      svc.findAllAssessments('t1', undefined, undefined, { after }),
    );
    expect(out.rows).toHaveLength(101);
    expect(out.total).toBe(101);
    const small = await svc.findAllAssessments('t1', undefined, undefined, {
      limit: 5,
    });
    expect(small.data).toHaveLength(5);
    expect(small.meta.hasMore).toBe(true);
    // a limit above the ceiling is clamped, not honoured
    const big = await svc.findAllAssessments('t1', undefined, undefined, {
      limit: 5000,
    });
    expect(big.meta.limit).toBe(100);
  });

  it('assessment grades: 101 rows need a second page and total is exact', async () => {
    const prisma = { grades: table(ids(101, { assessment_id: 'as1' })) };
    const out = await walk((after) =>
      getReadableAssessmentGrades(asPrisma(prisma), 'as1', 't1', undefined, {
        after,
      }),
    );
    expect(out.rows).toHaveLength(101);
    expect(out.total).toBe(101);
  });

  it('workflow list pages through the same population workflowStats counts', async () => {
    const rows = ids(101, {
      name: 'A',
      type: 'test',
      status: 'draft',
      workflow_status: 'draft',
    });
    const prisma = {
      assessments: {
        ...table(rows),
        groupBy: jest.fn(async () => [
          { workflow_status: 'draft', _count: { _all: 101 } },
        ]),
      },
    };
    const svc = new GradesAssessmentsListService(asPrisma(prisma));
    const list = await walk((after) =>
      svc.workflowList('t1', undefined, { after }),
    );
    expect(list.rows).toHaveLength(101);
    expect(list.total).toBe(101);
  });
});
