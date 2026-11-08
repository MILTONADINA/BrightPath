import { PrismaService } from '../prisma/prisma.service';
import { AssessmentsGradesService } from './assessments-grades.service';

// Reproduction only: ownership is stubbed to echo the caller's roles so the
// delete state guard (not ownership) is what decides the case.
jest.mock('./assessment-ownership', () => {
  const actual =
    jest.requireActual<typeof import('./assessment-ownership')>(
      './assessment-ownership',
    );
  return {
    ...actual,
    assertCallerCanMutateAssessment: jest.fn(
      async (_p: unknown, _a: unknown, _t: unknown, caller?: { roles?: string[] }) =>
        caller?.roles ?? [],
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

describe('repro: assessment delete state guard', () => {
  it('c1r3: a plain teacher must not soft-delete a released assessment with zero grades', async () => {
    const db = createDb({ status: 'released' });
    const svc = new AssessmentsGradesService(db.prisma);

    await expect(
      svc.delete(ASSESSMENT, TENANT, {
        userId: 'teacher-1',
        roles: ['teacher'],
      }),
    ).rejects.toThrow();

    expect(db.row.deleted_at).toBeNull();
  });
});
