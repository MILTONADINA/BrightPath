import { ConflictException } from '@nestjs/common';
import { transitionAssessmentStatus } from './assessment-status-transition';

jest.mock('./assessment-ownership', () => ({
  ...jest.requireActual('./assessment-ownership'),
  assertCallerCanMutateAssessment: jest.fn(
    async (
      _p: unknown,
      _a: unknown,
      _t: unknown,
      caller?: { roles?: string[] },
    ) => caller?.roles ?? [],
  ),
}));

// Regression (ledger assessments-5, medium): the status compare-and-set in
// transitionAssessmentStatus must key on the row's real source status. A legacy
// assessment whose status is NULL is treated as draft by the status graph, but
// its CAS must match `status: null`. Restoring `?? 'draft'` makes the CAS match
// no row, so a valid transition is refused with a false 409.
const ID = '11111111-1111-4111-8111-111111111111';
const TENANT = '22222222-2222-4222-8222-222222222222';
const TEACHER = { userId: 'teacher-1', roles: ['teacher'] };

function makeDb(status: string | null) {
  const row = {
    id: ID,
    tenant_id: TENANT,
    status,
    class_section_id: 'class-a',
    subject_id: 'subject-a',
  };
  // Honours the CAS predicate exactly: a stale or wrong source status matches 0.
  const updateMany = jest.fn(
    async ({
      where,
      data,
    }: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      const hit =
        row.id === where.id &&
        row.tenant_id === where.tenant_id &&
        row.status === where.status &&
        row.class_section_id === where.class_section_id &&
        row.subject_id === where.subject_id;
      if (!hit) return { count: 0 };
      Object.assign(row, data);
      return { count: 1 };
    },
  );
  const prisma: Record<string, unknown> = {
    assessments: {
      findFirst: jest.fn(async () => ({ ...row })),
      updateMany,
    },
  };
  prisma.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(prisma),
  );
  return { prisma, row, updateMany };
}

describe('assessment status CAS keys on the real source status (assessments-5)', () => {
  it('transitions a NULL-status assessment by compare-and-set on status null', async () => {
    const { prisma, row, updateMany } = makeDb(null);

    await expect(
      transitionAssessmentStatus(
        prisma as never,
        ID,
        TENANT,
        'published',
        TEACHER,
      ),
    ).resolves.toBeDefined();

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: ID, status: null }),
      }),
    );
    expect(row.status).toBe('published');
  });

  it('still transitions an explicit draft assessment by compare-and-set on draft', async () => {
    const { prisma, row, updateMany } = makeDb('draft');

    await transitionAssessmentStatus(
      prisma as never,
      ID,
      TENANT,
      'published',
      TEACHER,
    );

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'draft' }),
      }),
    );
    expect(row.status).toBe('published');
  });

  it('refuses with 409 when the row changed concurrently (CAS count 0)', async () => {
    const { prisma, row } = makeDb(null);
    // Our read sees the stale NULL status; another request then flips the row,
    // so the compare-and-set on the stale source status matches nothing.
    prisma.assessments = {
      ...(prisma.assessments as object),
      findFirst: jest.fn(async () => ({
        id: ID,
        tenant_id: TENANT,
        status: null,
        class_section_id: 'class-a',
        subject_id: 'subject-a',
      })),
    };
    row.status = 'submitted';

    await expect(
      transitionAssessmentStatus(
        prisma as never,
        ID,
        TENANT,
        'published',
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
