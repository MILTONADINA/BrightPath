import { ConflictException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { schoolCapabilityGrants } from '../../auth/role-grants/school-capability-grants.helper';
import {
  assertLearnerBatchAuthority,
  loadScopedLearnerBatch,
} from '../learner-batch/learner-batch-scope.helper';
import { LearnerBatchService } from '../learner-batch/learner-batch.service';
import { EnrolmentBatchService } from './enrolment-batch.service';
import { EnrolmentBatchCreateDto } from './enrolment-batch.dto';
import {
  commitEnrolmentBatchItem,
  enrolmentBatchFailure,
  ENROLMENT_BATCH_POLICY_VERSION,
} from './enrolment-batch-item.helper';
import {
  persistEnrolmentBatch,
  validateEnrolmentBatch,
} from './enrolment-batch-create.helper';
import {
  actor,
  asPrisma,
  asTx,
  batchRow,
  context,
  input,
  itemTx,
  SCHOOL,
  TENANT,
  POLICY,
  LEARNER,
  MEMBERSHIP,
  ITEM,
  COHORT,
} from './enrolment-batch.spec-helper';

jest.mock('../../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual(
    '../../auth/role-grants/school-capability-grants.helper',
  ),
  schoolCapabilityGrants: jest.fn(),
}));
const grants = jest.mocked(schoolCapabilityGrants);

beforeEach(() => {
  grants.mockReset();
  grants.mockResolvedValue([{ organizationId: SCHOOL }]);
});

describe('BP-ENROLMENT-BATCH-001 service boundary, bounded existing learners and independent authority', () => {
  it('drives the shared lease, item transaction, counters and finalization, then replays without another membership', async () => {
    const tx = itemTx();
    const batch: ReturnType<typeof batchRow> & { lease_owner: string | null } =
      { ...batchRow(), state: 'validated', lease_owner: null };
    let pending = true;
    tx.learner_batches.findFirst.mockImplementation(
      async ({ where }: { where: { pending_count?: number } }) =>
        where.pending_count !== undefined &&
        where.pending_count !== batch.pending_count
          ? null
          : batch,
    );
    tx.learner_batches.updateMany.mockImplementation(
      async ({
        data,
      }: {
        data: {
          state?: string;
          lease_owner?: string | null;
          pending_count?: { decrement: number };
          committed_count?: { increment: number };
        };
      }) => {
        if (data.state) batch.state = data.state;
        if (data.lease_owner !== undefined)
          batch.lease_owner = data.lease_owner;
        if (data.pending_count)
          batch.pending_count -= data.pending_count.decrement;
        if (data.committed_count)
          batch.committed_count += data.committed_count.increment;
        return { count: 1 };
      },
    );
    tx.learner_batch_items.updateMany.mockImplementation(async () => {
      if (!pending) return { count: 0 };
      pending = false;
      return { count: 1 };
    });
    const prisma = {
      ...tx,
      $transaction: jest.fn(async (run: (client: object) => Promise<unknown>) =>
        run(tx),
      ),
    };
    const service = new EnrolmentBatchService(asPrisma(prisma), context.audit);
    const first = await service.commit(actor, context.batchId, input.intent_id);
    expect(first.state).toBe('committed');
    expect(first.counts).toMatchObject({ pending: 0, committed: 1 });
    expect(batch.lease_owner).toBeNull();
    const replay = await service.commit(
      actor,
      context.batchId,
      input.intent_id,
    );
    expect(replay).toEqual(first);
    expect(tx.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    expect(tx.enrolment_prerequisite_records.updateMany).toHaveBeenCalledTimes(
      1,
    );
    expect(tx.students.create).not.toHaveBeenCalled();
  });
  it('accepts 1500 distinct existing-learner items through the service without any domain effect', async () => {
    const tx = itemTx();
    tx.learner_batches.findFirst.mockResolvedValue(null);
    const prisma = {
      ...tx,
      $transaction: jest.fn(async (run: (client: object) => Promise<unknown>) =>
        run(tx),
      ),
    };
    const dto = {
      ...input,
      items: Array.from({ length: 1500 }, (_, index) => ({
        ...input.items[0],
        item_id: randomUUID(),
        learner_id: randomUUID(),
        learner_number: `LN-${index}`,
      })),
    };
    await new EnrolmentBatchService(asPrisma(prisma), context.audit).create(
      actor,
      dto,
    );
    expect(tx.learner_batches.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          total_items: 1500,
          pending_count: 1500,
        }),
      }),
    );
    expect(
      tx.learner_batch_items.createMany.mock.calls[0][0].data,
    ).toHaveLength(1500);
    expect(tx.students.create).not.toHaveBeenCalled();
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
  });

  it.each(['learner-onboard', 'enrolment'] as const)(
    'cannot resume a stored %s batch through the other capability route',
    async (storedOperation) => {
      const tx = itemTx();
      tx.learner_batches.findFirst.mockImplementation(
        async ({ where }: { where: { operation?: string } }) =>
          where.operation === storedOperation ? batchRow() : null,
      );
      const service =
        storedOperation === 'enrolment'
          ? new LearnerBatchService(asPrisma(tx))
          : new EnrolmentBatchService(asPrisma(tx), context.audit);
      await expect(
        service.commit(actor, context.batchId, input.intent_id),
      ).rejects.toThrow('Learner batch not found');
      expect(tx.learner_batches.updateMany).not.toHaveBeenCalled();
      expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
      expect(tx.students.create).not.toHaveBeenCalled();
    },
  );
  it('refuses an onboarding-only principal before reading or persisting an enrolment batch', async () => {
    grants.mockImplementation(async (_client, request) =>
      request.capabilities.includes('BP-LEARNER-ONBOARD-BATCH-001')
        ? [{ organizationId: SCHOOL }]
        : [],
    );
    const tx = itemTx();
    await assertLearnerBatchAuthority(asPrisma(tx), actor, SCHOOL);
    await expect(
      new EnrolmentBatchService(asPrisma(tx), context.audit).create(
        actor,
        input,
      ),
    ).rejects.toThrow('not granted');
    expect(tx.learner_batches.findFirst).not.toHaveBeenCalled();
    expect(tx.learner_batches.create).not.toHaveBeenCalled();
  });

  it('allows enrolment authority while refusing onboarding authority in the reverse direction', async () => {
    grants.mockImplementation(async (_client, request) =>
      request.capabilities.includes('BP-ENROLMENT-BATCH-001')
        ? [{ organizationId: SCHOOL }]
        : [],
    );
    const tx = itemTx();
    await expect(commitEnrolmentBatchItem(asTx(tx), context, 0)).resolves.toBe(
      'committed',
    );
    await expect(
      new LearnerBatchService(asPrisma(tx)).create(actor, {
        organization_id: SCHOOL,
        intent_id: input.intent_id,
        academic_year_id: COHORT,
        items: [
          {
            learner_number: 'LN-2',
            first_name: 'A',
            last_name: 'B',
            status: 'enrolled',
          },
        ],
      }),
    ).rejects.toThrow('not granted');
    expect(tx.students.create).not.toHaveBeenCalled();
  });

  it.each(['learner-onboard', 'enrolment'] as const)(
    'scopes every batch load to tenant, granted school and persisted operation %s',
    async (operation) => {
      const tx = itemTx();
      await loadScopedLearnerBatch(
        asPrisma(tx),
        actor,
        context.batchId,
        operation,
      );
      expect(tx.learner_batches.findFirst).toHaveBeenCalledWith({
        where: {
          id: context.batchId,
          tenant_id: TENANT,
          operation,
          organization_id: { in: [SCHOOL] },
        },
      });
    },
  );

  it('accepts 1500 items at DTO validation, refuses 1501 at DTO and service before any effect', async () => {
    const accepted = plainToInstance(EnrolmentBatchCreateDto, {
      ...input,
      items: Array.from({ length: 1500 }, () => input.items[0]),
    });
    expect(await validate(accepted)).toEqual([]);
    const refused = plainToInstance(EnrolmentBatchCreateDto, {
      ...input,
      items: [...accepted.items, input.items[0]],
    });
    expect(
      (await validate(refused)).some((error) => error.property === 'items'),
    ).toBe(true);
    const tx = itemTx();
    await expect(
      new EnrolmentBatchService(asPrisma(tx), context.audit).create(
        actor,
        refused,
      ),
    ).rejects.toThrow();
    expect(grants).not.toHaveBeenCalled();
    expect(tx.learner_batches.create).not.toHaveBeenCalled();
    expect(tx.students.create).not.toHaveBeenCalled();
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
  });

  it('validation persists only the operation-tagged intent and item records, never a learner or membership', async () => {
    const tx = itemTx();
    const findings = await validateEnrolmentBatch(asTx(tx), TENANT, input);
    expect(findings).toEqual([
      {
        outcome: 'pending',
        code: null,
        duplicate: null,
        policyVersion: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
      },
    ]);
    await persistEnrolmentBatch(
      asTx(tx),
      actor,
      input,
      findings,
      'digest',
      'intent-key',
    );
    expect(tx.learner_batches.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          operation: 'enrolment',
          cohort_version_id: COHORT,
          contract_version: 3,
        }),
      }),
    );
    expect(tx.learner_batch_items.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          item_id: ITEM,
          student_id: LEARNER,
          learner_number: 'LN-1',
        }),
      ],
    });
    expect(tx.students.create).not.toHaveBeenCalled();
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(tx.enrolment_prerequisite_records.updateMany).not.toHaveBeenCalled();
  });

  it('an unknown learner is refused, never created', async () => {
    const tx = itemTx();
    tx.students.findFirst.mockResolvedValue(null);
    await expect(
      commitEnrolmentBatchItem(asTx(tx), context, 0),
    ).rejects.toMatchObject({
      response: {
        code: 'ENROLMENT_BATCH_LEARNER_NOT_FOUND',
        policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
      },
    });
    expect(tx.students.create).not.toHaveBeenCalled();
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
  });

  it('terminal intent replay returns the stored aggregate without lease or domain effects', async () => {
    const tx = itemTx();
    tx.learner_batches.findFirst.mockResolvedValue({
      ...batchRow(),
      state: 'committed',
      committed_count: 1,
      pending_count: 0,
    });
    const result = await new EnrolmentBatchService(
      asPrisma(tx),
      context.audit,
    ).commit(actor, context.batchId, input.intent_id);
    expect(result.state).toBe('committed');
    expect(tx.learner_batches.updateMany).not.toHaveBeenCalled();
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(tx.students.create).not.toHaveBeenCalled();
  });

  it('a terminal item is never reapplied during a resumed chunk', async () => {
    const tx = itemTx();
    tx.learner_batch_items.findFirst.mockResolvedValue(null);
    await expect(
      commitEnrolmentBatchItem(asTx(tx), context, 0),
    ).resolves.toBeNull();
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(tx.learner_batch_items.updateMany).not.toHaveBeenCalled();
  });

  it('an active membership in this cohort refuses the item as ENROLMENT_DUPLICATE_ACTIVE, with no membership or prerequisite effect', async () => {
    const tx = itemTx();
    tx.enrolment_memberships.findFirst.mockImplementation(
      async ({ where }: { where: { status?: string } }) =>
        where.status === 'active' ? { id: 'membership-old' } : null,
    );
    const error = await commitEnrolmentBatchItem(asTx(tx), context, 0).catch(
      (caught: unknown) => caught,
    );
    expect(enrolmentBatchFailure(error)).toMatchObject({
      outcome: 'conflicted',
      code: 'ENROLMENT_DUPLICATE_ACTIVE',
    });
    expect(tx.enrolment_memberships.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          learner_id: LEARNER,
          cohort_version_id: COHORT,
          status: 'active',
        }),
      }),
    );
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(tx.enrolment_prerequisite_records.updateMany).not.toHaveBeenCalled();
    expect(tx.learner_batch_items.updateMany).not.toHaveBeenCalled();
  });

  it('a lost lease stops the item before any membership or prerequisite effect', async () => {
    const tx = itemTx();
    tx.learner_batches.findFirst.mockResolvedValue(null);
    await expect(
      commitEnrolmentBatchItem(asTx(tx), context, 0),
    ).rejects.toThrow('Batch lease lost');
    expect(tx.enrolment_memberships.create).not.toHaveBeenCalled();
    expect(tx.enrolment_prerequisite_records.updateMany).not.toHaveBeenCalled();
    expect(tx.learner_batch_items.updateMany).not.toHaveBeenCalled();
  });

  it('the shared membership helper writes one membership and consumes one prerequisite, never a placement or learner', async () => {
    const tx = itemTx();
    expect(await commitEnrolmentBatchItem(asTx(tx), context, 0)).toBe(
      'committed',
    );
    expect(tx.enrolment_memberships.create).toHaveBeenCalledTimes(1);
    expect(tx.enrolment_prerequisite_records.updateMany).toHaveBeenCalledTimes(
      1,
    );
    expect(tx.student_enrollments.create).not.toHaveBeenCalled();
    expect(tx.students.create).not.toHaveBeenCalled();
    expect(tx.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          outcome: 'committed',
          enrollment_id: MEMBERSHIP,
          student_id: LEARNER,
          effect_id: MEMBERSHIP,
          policy_version: `${ENROLMENT_BATCH_POLICY_VERSION}:${POLICY}`,
        }),
      }),
    );
  });

  it('preserves typed refusals and isolates unknown outcomes rather than retrying blindly', () => {
    expect(
      enrolmentBatchFailure(
        new ConflictException({
          code: 'ENROLMENT_COHORT_FULL',
          policy_version: 'version',
        }),
      ),
    ).toEqual({
      outcome: 'conflicted',
      code: 'ENROLMENT_COHORT_FULL',
      policyVersion: 'version',
    });
    expect(enrolmentBatchFailure(new Error('lost response'))).toMatchObject({
      outcome: 'indeterminate',
      code: 'ENROLMENT.BATCH.OUTCOME_UNKNOWN',
    });
  });
});
