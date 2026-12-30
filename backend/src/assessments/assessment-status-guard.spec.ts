import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AssessmentsGradesService } from './assessments-grades.service';
import { GradesAssessmentsWorkflowService } from '../grades/grades-assessments-workflow.service';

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

// Ownership is stubbed to echo the caller's roles so the approval graph (not
// ownership) is what decides each case.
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
  status: string | null;
  class_section_id: string | null;
  subject_id: string | null;
  deleted_at: Date | null;
};

function createDb(initial: Partial<Row>) {
  const row: Row = {
    id: ASSESSMENT,
    tenant_id: TENANT,
    status: 'draft',
    class_section_id: 'class-a',
    subject_id: 'subject-a',
    deleted_at: null,
    ...initial,
  };
  const statusMatches = (want: unknown, actual: string | null): boolean =>
    typeof want === 'object' && want !== null && 'in' in want
      ? (want.in as (string | null)[]).includes(actual)
      : want === actual;
  const matches = (where: Record<string, unknown>) =>
    where.id === row.id &&
    where.tenant_id === row.tenant_id &&
    (where.status === undefined || statusMatches(where.status, row.status)) &&
    (where.deleted_at === undefined || where.deleted_at === row.deleted_at) &&
    (where.class_section_id === undefined ||
      where.class_section_id === row.class_section_id) &&
    (where.subject_id === undefined || where.subject_id === row.subject_id);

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
  };
  const prisma = {
    assessments,
    grades: { count: jest.fn(async () => 0) },
    $queryRaw: jest.fn(async () =>
      row.deleted_at === null
        ? [
            {
              id: row.id,
              class_section_id: row.class_section_id,
              subject_id: row.subject_id,
            },
          ]
        : [],
    ),
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(prisma),
    ),
  };
  return { prisma: prisma as unknown as PrismaService, row };
}

describe('generic status transition approval graph (INV-AUTHZ-023)', () => {
  it('c1r1 (exam_officer released from published): must reject, named path requires verified', async () => {
    const db = createDb({ status: 'published' });
    const svc = new AssessmentsGradesService(db.prisma);

    await expect(
      svc.updateStatus(ASSESSMENT, TENANT, 'released', {
        userId: 'officer-1',
        roles: ['exam_officer'],
      }),
    ).rejects.toThrow('Invalid assessment status transition');

    expect(db.row.status).toBe('published');
  });

  it.each(['draft', 'published'])(
    'c1r2/c1r3 (teacher verified->%s): a plain teacher must not reverse HOD verification',
    async (target) => {
      const db = createDb({ status: 'verified' });
      const svc = new AssessmentsGradesService(db.prisma);

      await expect(
        svc.updateStatus(ASSESSMENT, TENANT, target, {
          userId: 'teacher-1',
          roles: ['teacher'],
        }),
      ).rejects.toThrow();

      expect(db.row.status).toBe('verified');
    },
  );

  it('generic flip: submitted -> verified is allowed for the exam officer; published -> verified is refused', async () => {
    const ok = createDb({ status: 'submitted' });
    await new AssessmentsGradesService(ok.prisma).updateStatus(
      ASSESSMENT,
      TENANT,
      'verified',
      { userId: 'officer-1', roles: ['exam_officer'] },
    );
    expect(ok.row.status).toBe('verified');

    const refused = createDb({ status: 'published' });
    await expect(
      new AssessmentsGradesService(refused.prisma).updateStatus(
        ASSESSMENT,
        TENANT,
        'verified',
        { userId: 'officer-1', roles: ['exam_officer'] },
      ),
    ).rejects.toThrow(
      'Invalid assessment status transition: published → verified',
    );
    expect(refused.row.status).toBe('published');
  });
});

describe('named HOD path and generic path share one source table (INV-AUTHZ-023)', () => {
  // verified is excluded: verified -> verified is a same-state write (no
  // transition) on the generic path, while the named path is a CAS on the
  // transition source, so the two are not comparable there.
  it.each(['draft', 'published', 'submitted', 'released'])(
    'verify from %s: the named HOD writer and the generic writer agree',
    async (source) => {
      const generic = createDb({ status: source });
      const genericAccepts = await new AssessmentsGradesService(generic.prisma)
        .updateStatus(ASSESSMENT, TENANT, 'verified', {
          userId: 'officer-1',
          roles: ['exam_officer'],
        })
        .then(
          () => true,
          () => false,
        );

      const named = createDb({ status: source });
      // The named HOD path records its decision (INV-SEC-010), so the audit
      // stub must provide record().
      const audit = {
        record: jest.fn().mockResolvedValue({}),
      } as Partial<AuditService> as AuditService;
      const namedAccepts = await new GradesAssessmentsWorkflowService(
        named.prisma,
        audit,
      )
        .verifyAssessmentAsHOD(ASSESSMENT, true, '', 'hod-1', TENANT)
        .then(
          () => true,
          () => false,
        );

      expect(namedAccepts).toBe(genericAccepts);
      expect(genericAccepts).toBe(source === 'submitted');
      if (!genericAccepts) expect(named.row.status).toBe(source);
    },
  );
});
