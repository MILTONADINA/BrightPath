import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { LearnerBatchService } from './learner-batch.service';
import * as scope from './learner-batch-scope.helper';
import { runEnrollmentSerializableTransaction } from '../enrollment-serializable-transaction';
import {
  ACTOR,
  BATCH,
  GRADE,
  INTENT,
  itemTx,
  PUBLISHED_POLICY,
  SCHOOL,
  SECTION,
  TENANT,
  YEAR,
} from './learner-batch.spec-helper';

/**
 * Service-boundary proof (PROFILE-R2 answer 2): a commit refused for want of a
 * published enrolment-prerequisite policy leaves the batch resumable. The lease
 * helper and the chunk run for real over an in-memory store that evaluates each
 * `where`; only the Serializable item transaction and the audit/seat side effects
 * are doubles.
 */

jest.mock('../enrollment-serializable-transaction', () => ({
  runEnrollmentSerializableTransaction: jest.fn(),
}));
jest.mock('./learner-batch-scope.helper', () => ({
  ...jest.requireActual('./learner-batch-scope.helper'),
  assertLearnerBatchAuthority: jest.fn(),
  loadScopedLearnerBatch: jest.fn(),
}));
jest.mock('../enrollment-bulk-capacity-guard', () => ({
  resolveBulkEnrollDate: jest.fn(),
}));
jest.mock('./learner-batch-audit.helper', () => ({
  writeLearnerBatchAudit: jest.fn(),
}));

type Row = Record<string, unknown>;

const runItem = runEnrollmentSerializableTransaction as jest.Mock;

/** Evaluates the where-shapes the batch code uses; an unknown operator fails closed. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') {
      return (cond as Row[]).some((alt) => matches(row, alt));
    }
    const actual = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Row;
      if ('in' in c) return (c.in as unknown[]).includes(actual);
      if ('not' in c) return actual !== c.not;
      if ('lt' in c) {
        return (
          actual instanceof Date && actual.getTime() < (c.lt as Date).getTime()
        );
      }
      return false;
    }
    return actual === cond;
  });
}

/** Applies plain values and increment/decrement operators to a stored row. */
function applyData(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    if (
      value !== null &&
      typeof value === 'object' &&
      !(value instanceof Date)
    ) {
      const op = value as { increment?: number; decrement?: number };
      const current = Number(row[key] ?? 0);
      row[key] =
        op.increment !== undefined
          ? current + op.increment
          : current - (op.decrement ?? 0);
    } else {
      row[key] = value;
    }
  }
}

function freshBatch(): Row {
  return {
    id: BATCH,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    academic_year_id: YEAR,
    intent_id: INTENT,
    contract_version: 2,
    state: 'validated',
    total_items: 1,
    next_item_index: 0,
    pending_count: 1,
    committed_count: 0,
    rejected_count: 0,
    conflicted_count: 0,
    indeterminate_count: 0,
    skipped_duplicate_count: 0,
    lease_owner: null,
    lease_expires_at: null,
    completed_at: null,
    updated_at: new Date('2026-11-01T00:00:00.000Z'),
  };
}

function freshItem(): Row {
  return {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    batch_id: BATCH,
    item_index: 0,
    learner_number: 'LN-0',
    first_name: 'First0',
    last_name: 'Last0',
    grade_level_id: GRADE,
    class_section_id: SECTION,
    requested_status: 'enrolled',
    date_of_birth: new Date('2015-01-01'),
    gender: 'female',
    outcome: 'pending',
  };
}

describe('feature-96 FR-007 PROFILE-R2 Q2: a refused bulk commit leaves the batch resumable', () => {
  let batch: Row;
  let items: Row[];
  let policy: Row | null;
  let membershipCreate: jest.Mock;
  let service: LearnerBatchService;
  const actor = { tenantId: TENANT, actorId: ACTOR };

  const learnerBatchesDelegate = {
    findFirst: jest.fn(async ({ where }: { where: Row }) =>
      matches(batch, where) ? { ...batch } : null,
    ),
    updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      if (!matches(batch, where)) return { count: 0 };
      applyData(batch, data);
      return { count: 1 };
    }),
  };

  const learnerBatchItemsDelegate = {
    findMany: jest.fn(async ({ where, take }: { where: Row; take: number }) =>
      items
        .filter((row) => matches(row, where))
        .sort((a, b) => Number(a.item_index) - Number(b.item_index))
        .slice(0, take)
        .map((row) => ({ ...row })),
    ),
    findFirst: jest.fn(async ({ where }: { where: Row }) => {
      const row = items.find((candidate) => matches(candidate, where));
      return row ? { ...row } : null;
    }),
    updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      const row = items.find((candidate) => matches(candidate, where));
      if (!row) return { count: 0 };
      applyData(row, data);
      return { count: 1 };
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    batch = freshBatch();
    items = [freshItem()];
    policy = null;
    membershipCreate = jest.fn();

    const fake = {
      learner_batches: learnerBatchesDelegate,
      learner_batch_items: learnerBatchItemsDelegate,
      enrolment_prerequisite_policy_versions: {
        findFirst: jest.fn(async () => policy),
      },
      enrolment_memberships: { create: membershipCreate },
      $transaction: jest.fn(async (run: (tx: unknown) => unknown) => run(fake)),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        LearnerBatchService,
        { provide: PrismaService, useValue: fake },
      ],
    }).compile();
    service = moduleRef.get(LearnerBatchService);

    (scope.loadScopedLearnerBatch as jest.Mock).mockImplementation(
      async () => ({ ...batch }),
    );
    (scope.assertLearnerBatchAuthority as jest.Mock).mockResolvedValue(
      undefined,
    );
    runItem.mockImplementation(
      async (_prisma: unknown, run: (tx: unknown) => unknown) =>
        run({
          ...itemTx({ item: { ...items[0] }, learner: null }),
          learner_batches: learnerBatchesDelegate,
          learner_batch_items: learnerBatchItemsDelegate,
        }),
    );
    (
      jest.requireMock('../enrollment-bulk-capacity-guard') as {
        resolveBulkEnrollDate: jest.Mock;
      }
    ).resolveBulkEnrollDate.mockResolvedValue(new Date('2026-11-10'));
  });

  it('refuses the commit with no published policy and leaves the batch validated, unlocked and untouched', async () => {
    await expect(service.commit(actor, BATCH, INTENT)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED' },
    });

    expect(batch.state).toBe('validated');
    expect(batch.lease_owner).toBeNull();
    expect(batch.pending_count).toBe(1);
    expect(items[0].outcome).toBe('pending');
    expect(runItem).not.toHaveBeenCalled();
    expect(membershipCreate).not.toHaveBeenCalled();
  });

  it('a later commit after a policy is published succeeds from the same batch', async () => {
    await expect(service.commit(actor, BATCH, INTENT)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED' },
    });

    policy = PUBLISHED_POLICY;
    const out = await service.commit(actor, BATCH, INTENT);

    expect(out).toMatchObject({ batch_id: BATCH, state: 'committed' });
    expect(items[0].outcome).toBe('committed');
    expect(batch.lease_owner).toBeNull();
    expect(runItem).toHaveBeenCalledTimes(1);
  });
});
