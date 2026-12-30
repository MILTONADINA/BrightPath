import { Prisma } from '@prisma/client';
import {
  asPrisma,
  matches,
  type Row,
} from '../../common/testing/in-memory-where';
import { commitLearnerBatchItem } from './learner-batch-item-commit.helper';
import { runLearnerBatchChunk } from './learner-batch-chunk.helper';
import {
  itemContext,
  itemTx,
  OTHER_SCHOOL,
  PUBLISHED_POLICY,
  SCHOOL,
  TENANT,
} from './learner-batch.spec-helper';

const standalone = {
  id: SCHOOL,
  tenant_id: TENANT,
  type: 'school',
  parent_organization_id: null,
};
const group = [
  { ...standalone, id: 'group-root', type: 'group' },
  { ...standalone, parent_organization_id: 'group-root' },
  {
    ...standalone,
    id: OTHER_SCHOOL,
    parent_organization_id: 'group-root',
  },
];

function learner(tenantId = TENANT, schoolId = OTHER_SCHOOL) {
  return {
    id: 'student-existing',
    tenant_id: tenantId,
    organization_id: schoolId,
    admission_number: 'LN-0',
    current_status: 'active',
    deleted_at: null,
  };
}

/** Real chunk/transaction helpers; doubles evaluate scope and the tenant-wide key. */
function fixture(organizations: Row[], students: Row[] = []) {
  const tx = itemTx();
  tx.organizations.findMany.mockImplementation(
    ({ where, take }: { where: Row; take: number }) =>
      Promise.resolve(
        organizations.filter((row) => matches(row, where)).slice(0, take),
      ),
  );
  tx.students.findFirst.mockImplementation(({ where }: { where: Row }) =>
    Promise.resolve(students.find((row) => matches(row, where)) ?? null),
  );
  tx.students.create.mockImplementation(({ data }: { data: Row }) => {
    if (
      students.some(
        (row) =>
          row.tenant_id === data.tenant_id &&
          row.admission_number === data.admission_number,
      )
    ) {
      throw new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { target: ['tenant_id', 'admission_number'] },
      });
    }
    students.push({ ...data, id: 'student-new' });
    return Promise.resolve({ id: 'student-new' });
  });
  const db = {
    ...tx,
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(PUBLISHED_POLICY),
    },
    learner_batch_items: {
      ...tx.learner_batch_items,
      findMany: jest.fn().mockResolvedValue([{ item_index: 0 }]),
    },
    $transaction: jest.fn(
      (run: (client: Prisma.TransactionClient) => Promise<unknown>) =>
        run(asPrisma(tx)),
    ),
  };
  return { tx, db };
}

function decision(tx: ReturnType<typeof itemTx>) {
  const write: { data: Row } =
    tx.learner_batch_items.updateMany.mock.calls[0][0];
  const { outcome, error_code, student_id, enrollment_id, effect_id } =
    write.data;
  return { outcome, error_code, student_id, enrollment_id, effect_id };
}

const refused = {
  outcome: 'rejected',
  error_code: 'ENROLMENT.BATCH.TARGET_INVALID',
  student_id: null,
  enrollment_id: null,
  effect_id: null,
};

function expectNoLearnerEffects(tx: ReturnType<typeof itemTx>) {
  expect(tx.students.findFirst).not.toHaveBeenCalled();
  expect(tx.students.create).not.toHaveBeenCalled();
  expect(tx.student_enrollments.create).not.toHaveBeenCalled();
}

describe('SEC-114 learner-batch commit number opacity', () => {
  it.each([false, true])(
    'refuses sibling, absent and foreign numbers identically before a unique write (learnerOnly=%s)',
    async (learnerOnly) => {
      for (const students of [[learner()], [], [learner('foreign-tenant')]]) {
        const { tx, db } = fixture(group, students);
        expect(
          await runLearnerBatchChunk(
            asPrisma(db),
            itemContext({ learnerOnly }),
          ),
        ).toBe(1);
        expect(decision(tx)).toEqual(refused);
        expectNoLearnerEffects(tx);
        expect(tx.organizations.findMany).toHaveBeenCalledWith({
          where: { tenant_id: TENANT },
          select: { id: true, type: true, parent_organization_id: true },
          take: 2,
        });
        expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
        expect(tx.learner_batches.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              pending_count: { decrement: 1 },
              rejected_count: { increment: 1 },
            }),
          }),
        );
        expect(tx.audit_logs.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              changes: {
                item_index: 0,
                outcome: refused.outcome,
                error_code: refused.error_code,
                effect_id: null,
              },
            }),
          }),
        );
      }
    },
  );

  it.each([
    { organizations: [] },
    { organizations: [{ ...standalone, tenant_id: 'foreign-tenant' }] },
    { organizations: [{ ...standalone, id: OTHER_SCHOOL }] },
    { organizations: [{ ...standalone, type: 'group' }] },
    {
      organizations: [{ ...standalone, parent_organization_id: 'group-root' }],
    },
    { organizations: [standalone, { ...standalone, id: OTHER_SCHOOL }] },
  ])(
    'fails closed for invalid or ambiguous topology %j',
    async ({ organizations }) => {
      const { tx } = fixture(organizations);
      await commitLearnerBatchItem(asPrisma(tx), itemContext(), 0);
      expect(decision(tx)).toEqual(refused);
      expectNoLearnerEffects(tx);
    },
  );

  it.each([false, true])(
    'preserves standalone creation and ignores foreign-tenant topology (learnerOnly=%s)',
    async (learnerOnly) => {
      const { tx, db } = fixture([
        standalone,
        { ...standalone, id: OTHER_SCHOOL, tenant_id: 'foreign-tenant' },
      ]);
      await runLearnerBatchChunk(asPrisma(db), itemContext({ learnerOnly }));
      expect(decision(tx)).toMatchObject({
        outcome: 'committed',
        error_code: null,
        student_id: 'student-new',
      });
      expect(tx.students.create).toHaveBeenCalledTimes(1);
      expect(tx.student_enrollments.create).toHaveBeenCalledTimes(
        learnerOnly ? 0 : 1,
      );
    },
  );

  it.each([false, true])(
    'preserves standalone existing-learner rules (learnerOnly=%s)',
    async (learnerOnly) => {
      const { tx } = fixture([standalone], [learner(TENANT, SCHOOL)]);
      await commitLearnerBatchItem(
        asPrisma(tx),
        itemContext({ learnerOnly }),
        0,
      );
      expect(decision(tx)).toMatchObject({
        outcome: learnerOnly ? 'conflicted' : 'committed',
        student_id: learnerOnly ? null : 'student-existing',
      });
      expect(tx.students.create).not.toHaveBeenCalled();
    },
  );

  it('rechecks topology for every pending item and never reapplies terminal items', async () => {
    const { tx } = fixture(group);
    tx.organizations.findMany.mockResolvedValueOnce([standalone]);
    await commitLearnerBatchItem(asPrisma(tx), itemContext(), 0);
    expect(decision(tx).outcome).toBe('committed');
    tx.learner_batch_items.updateMany.mockClear();
    await commitLearnerBatchItem(asPrisma(tx), itemContext(), 1);
    expect(decision(tx)).toEqual(refused);
    expect(tx.students.create).toHaveBeenCalledTimes(1);
    tx.learner_batch_items.findFirst.mockResolvedValue(null);
    await expect(
      commitLearnerBatchItem(asPrisma(tx), itemContext(), 0),
    ).resolves.toBeNull();
    expect(tx.organizations.findMany).toHaveBeenCalledTimes(2);
  });
});
