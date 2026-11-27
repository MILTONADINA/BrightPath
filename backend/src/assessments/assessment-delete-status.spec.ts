import { PrismaService } from '../prisma/prisma.service';
import { AssessmentsGradesService } from './assessments-grades.service';

// Reproduction only: ownership is stubbed to echo the caller's roles so the
// delete state guard (not ownership) is what decides the case.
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
    status: 'released',
    class_section_id: 'class-a',
    subject_id: 'subject-a',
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
  // The row lock reads the same columns the delete uses; a test can override
  // it to model a concurrent status flip between the snapshot and the lock.
  const queryRaw = jest.fn(async () =>
    row.deleted_at === null
      ? [
          {
            id: row.id,
            class_section_id: row.class_section_id,
            subject_id: row.subject_id,
            status: row.status,
          },
        ]
      : [],
  );
  const prisma = {
    assessments,
    grades: { count: jest.fn(async () => 0) },
    $queryRaw: queryRaw,
    $transaction: jest.fn(
      async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> =>
        fn(prisma),
    ),
  };
  return { prisma: prisma as unknown as PrismaService, row, queryRaw };
}

describe('assessment delete approval guard (INV-AUTHZ-023)', () => {
  it('c1r3: a plain teacher must not soft-delete a released assessment with zero grades', async () => {
    const db = createDb({ status: 'released' });
    const svc = new AssessmentsGradesService(db.prisma);

    await expect(
      svc.delete(ASSESSMENT, TENANT, {
        userId: 'teacher-1',
        roles: ['teacher'],
      }),
    ).rejects.toThrow('Only HOD/exam-officer/admin may delete');

    expect(db.row.deleted_at).toBeNull();
  });

  it('a plain teacher must not soft-delete a verified assessment either', async () => {
    const db = createDb({ status: 'verified' });
    const svc = new AssessmentsGradesService(db.prisma);

    await expect(
      svc.delete(ASSESSMENT, TENANT, {
        userId: 'teacher-1',
        roles: ['teacher'],
      }),
    ).rejects.toThrow('Only HOD/exam-officer/admin may delete');

    expect(db.row.deleted_at).toBeNull();
  });

  it('re-checks the status under the row lock (verify after the snapshot still blocks a teacher)', async () => {
    const db = createDb({ status: 'draft' });
    db.queryRaw.mockResolvedValueOnce([
      {
        id: ASSESSMENT,
        class_section_id: 'class-a',
        subject_id: 'subject-a',
        status: 'verified',
      },
    ]);
    const svc = new AssessmentsGradesService(db.prisma);

    await expect(
      svc.delete(ASSESSMENT, TENANT, {
        userId: 'teacher-1',
        roles: ['teacher'],
      }),
    ).rejects.toThrow('Only HOD/exam-officer/admin may delete');

    expect(db.row.deleted_at).toBeNull();
  });

  it('privileged roles keep today’s delete behaviour on a released assessment', async () => {
    const db = createDb({ status: 'released' });
    const svc = new AssessmentsGradesService(db.prisma);

    await svc.delete(ASSESSMENT, TENANT, {
      userId: 'officer-1',
      roles: ['exam_officer'],
    });

    expect(db.row.deleted_at).not.toBeNull();
  });
});
