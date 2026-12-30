import { PrismaService } from '../prisma/prisma.service';
import { AssessmentsGradesService } from './assessments-grades.service';

/**
 * Grade review capability (BP-GRADE-APPROVE-001 in the assessment's school,
 * FR-014 separation) is stubbed as held here; it is proven against a
 * predicate-applying fake in hod/grade-review-target.FR-014.spec.ts. This
 * suite pins the legacy graph / ownership / HOD-binding behaviour after it.
 */
jest.mock('../hod/grade-review-target.helper', () => ({
  ...jest.requireActual<object>('../hod/grade-review-target.helper'),
  assertAssessmentReviewable: jest.fn().mockResolvedValue(undefined),
}));

// Reproduction only: the ownership predicate is stubbed to echo the caller's
// roles so the defect under test (non-atomic status write in update()) is the
// only thing that can fail. Ownership itself is covered by its own specs.
jest.mock('./assessment-ownership', () => {
  const actual = jest.requireActual<typeof import('./assessment-ownership')>(
    './assessment-ownership',
  );
  return {
    ...actual,
    assertCallerCanMutateAssessment: jest.fn(
      async (
        _p: unknown,
        _a: unknown,
        _t: unknown,
        caller?: { roles?: string[] },
      ) => caller?.roles ?? [],
    ),
  };
});

const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
const TENANT = '22222222-2222-4222-8222-222222222222';

type Row = {
  id: string;
  tenant_id: string;
  name: string;
  status: string | null;
  // FR-006: the authoritative maximum is the exact decimal column.
  max_marks_exact: string;
  class_section_id: string | null;
  subject_id: string | null;
  term_id: string | null;
  deleted_at: Date | null;
};

type Grade = {
  assessment_id: string;
  tenant_id: string;
  marks_obtained: number;
  deleted_at: Date | null;
};

/** Stateful fake: every write mutates `row`, every read filters by the real `where`. */
function createDb(initial: Partial<Row>, grades: Grade[] = []) {
  const row: Row = {
    id: ASSESSMENT,
    tenant_id: TENANT,
    name: 'Original',
    status: 'draft',
    max_marks_exact: '100',
    class_section_id: 'class-a',
    subject_id: 'subject-a',
    term_id: null,
    deleted_at: null,
    ...initial,
  };
  const matches = (where: Record<string, unknown>) =>
    where.id === row.id &&
    where.tenant_id === row.tenant_id &&
    (where.status === undefined || where.status === row.status) &&
    (where.deleted_at === undefined || where.deleted_at === row.deleted_at) &&
    (where.class_section_id === undefined ||
      where.class_section_id === row.class_section_id) &&
    (where.subject_id === undefined || where.subject_id === row.subject_id);
  const editable = (r: Row) =>
    r.status === null || !['released', 'verified'].includes(r.status);

  const assessments = {
    findFirst: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
      matches(where) ? { ...row } : null,
    ),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Partial<Row>;
      }) => {
        if (!matches(where)) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
    ),
    updateManyAndReturn: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Partial<Row>;
      }) => {
        if (!matches(where) || !editable(row)) return [];
        Object.assign(row, data);
        return [{ ...row }];
      },
    ),
  };
  const prisma = {
    assessments,
    grades: {
      count: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          grades.filter(
            (g) =>
              g.assessment_id === where.assessment_id &&
              g.tenant_id === where.tenant_id &&
              (where.deleted_at === undefined ||
                where.deleted_at === g.deleted_at) &&
              (where.marks_obtained === undefined ||
                g.marks_obtained > (where.marks_obtained as { gt: number }).gt),
          ).length,
      ),
    },
    $queryRaw: jest.fn(async () =>
      row.deleted_at === null
        ? [
            {
              id: row.id,
              name: row.name,
              subject_id: row.subject_id,
              class_section_id: row.class_section_id,
              term_id: row.term_id,
              max_marks_exact: row.max_marks_exact,
            },
          ]
        : [],
    ),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(prisma),
    ),
  };
  return {
    prisma: prisma as unknown as PrismaService,
    row,
  };
}

describe('assessment update() status and field edits are one atomic write', () => {
  it('c1r1/c1r2 (published->verified + rename): the graph refuses the status before any write', async () => {
    const db = createDb({ status: 'published' });
    const svc = new AssessmentsGradesService(db.prisma);

    // published -> verified skips the HOD-review request (verified is reached
    // only from submitted), so the request is refused before any write happens.
    await expect(
      svc.update(
        ASSESSMENT,
        TENANT,
        { status: 'verified', name: 'Renamed' } as never,
        { userId: 'admin-1', roles: ['admin'] },
      ),
    ).rejects.toThrow('Invalid assessment status transition');

    // Expected: the failed request left the assessment where it was.
    expect(db.row.status).toBe('published');
    expect(db.row.name).toBe('Original');
  });

  it('c1r4 (status->verified + total_marks below grades): a rejected request must not leave the new status committed', async () => {
    const db = createDb({ status: 'submitted' }, [
      {
        assessment_id: ASSESSMENT,
        tenant_id: TENANT,
        marks_obtained: 80,
        deleted_at: null,
      },
    ]);
    const svc = new AssessmentsGradesService(db.prisma);

    await expect(
      svc.update(
        ASSESSMENT,
        TENANT,
        { status: 'verified', total_marks: 50 } as never,
        { userId: 'admin-1', roles: ['admin'] },
      ),
    ).rejects.toThrow('Cannot lower max marks below existing recorded grades');

    expect(db.row.status).toBe('submitted');
    expect(db.row.max_marks_exact).toBe('100');
  });
});
