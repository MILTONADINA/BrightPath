import { ForbiddenException } from '@nestjs/common';
import {
  assertLearnerBatchAuthority,
  batchNotFound,
  loadScopedLearnerBatch,
} from './learner-batch-scope.helper';
import {
  findLearnerBatchItemPage,
  toLearnerBatchSummary,
} from './learner-batch-read.helper';
import { ACTOR, BATCH, OTHER_SCHOOL, SCHOOL, TENANT, YEAR } from './learner-batch.spec-helper';

const actor = { tenantId: TENANT, actorId: ACTOR };

function prismaWith(
  roles: Array<{ role: string; organization_id: string | null }>,
  batch: unknown = { id: BATCH },
) {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    learner_batches: { findFirst: jest.fn().mockResolvedValue(batch) },
  };
}

describe('learner batch scope', () => {
  it('lets a school admin act in their own school and reads roles for the actor in the tenant only', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: SCHOOL }]);
    await expect(
      assertLearnerBatchAuthority(prisma as never, actor, SCHOOL),
    ).resolves.toBeUndefined();
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: ACTOR, tenant_id: TENANT } }),
    );
  });

  it('refuses an admin of another school and a non-admin role (operator exclusion)', async () => {
    await expect(
      assertLearnerBatchAuthority(
        prismaWith([{ role: 'admin', organization_id: OTHER_SCHOOL }]) as never,
        actor,
        SCHOOL,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      assertLearnerBatchAuthority(
        prismaWith([{ role: 'teacher', organization_id: SCHOOL }]) as never,
        actor,
        SCHOOL,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('loads a batch with tenant, id and school predicates', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: SCHOOL }]);
    await loadScopedLearnerBatch(prisma as never, actor, BATCH);
    expect(prisma.learner_batches.findFirst).toHaveBeenCalledWith({
      where: { id: BATCH, tenant_id: TENANT, organization_id: { in: [SCHOOL] } },
    });
  });

  it('adds no school predicate for a tenant-wide admin', async () => {
    const prisma = prismaWith([{ role: 'admin', organization_id: null }]);
    await loadScopedLearnerBatch(prisma as never, actor, BATCH);
    expect(prisma.learner_batches.findFirst).toHaveBeenCalledWith({
      where: { id: BATCH, tenant_id: TENANT },
    });
  });

  it('answers the same 404 for an unknown batch and for an actor with no authority', async () => {
    const missing = prismaWith([{ role: 'admin', organization_id: SCHOOL }], null);
    await expect(loadScopedLearnerBatch(missing as never, actor, BATCH)).rejects.toMatchObject({
      code: batchNotFound().code,
    });
    const noAuthority = prismaWith([]);
    await expect(loadScopedLearnerBatch(noAuthority as never, actor, BATCH)).rejects.toMatchObject({
      code: batchNotFound().code,
    });
    expect(noAuthority.learner_batches.findFirst).not.toHaveBeenCalled();
  });

  it('rethrows non-authorization failures while resolving scope', async () => {
    const prisma = prismaWith([]);
    prisma.user_roles.findMany.mockRejectedValue(new Error('db down'));
    await expect(loadScopedLearnerBatch(prisma as never, actor, BATCH)).rejects.toThrow('db down');
  });
});

const batchRow = {
  id: BATCH,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  intent_id: 'intent',
  state: 'validated',
  total_items: 3,
  next_item_index: 1,
  pending_count: 1,
  committed_count: 2,
  rejected_count: 3,
  conflicted_count: 4,
  indeterminate_count: 5,
  skipped_duplicate_count: 6,
  contract_version: 1,
};

describe('learner batch read', () => {
  it('summarizes counts without leaking row internals', () => {
    expect(toLearnerBatchSummary(batchRow as never)).toEqual({
      batch_id: BATCH,
      intent_id: 'intent',
      organization_id: SCHOOL,
      academic_year_id: YEAR,
      state: 'validated',
      total_items: 3,
      next_item_index: 1,
      counts: {
        pending: 1,
        committed: 2,
        rejected: 3,
        conflicted: 4,
        indeterminate: 5,
        skipped_duplicate: 6,
      },
      contract_version: 1,
    });
  });

  const itemRow = (i: number) => ({
    item_index: i,
    item_id: `id-${i}`,
    learner_number: `LN-${i}`,
    first_name: 'F',
    last_name: 'L',
    outcome: 'committed',
    error_code: null,
    validation_code: null,
    policy_version: 1,
    effect_id: null,
    student_id: null,
    enrollment_id: null,
  });

  it('pages with batch-scoped predicates, probes one extra row and attaches the latest supersession', async () => {
    const prisma = {
      learner_batch_items: {
        findMany: jest.fn().mockResolvedValue([itemRow(0), itemRow(1), itemRow(2)]),
      },
      learner_batch_item_supersessions: {
        findMany: jest.fn().mockResolvedValue([
          { item_index: 0, outcome: 'rejected' },
          { item_index: 0, outcome: 'withdrawn' },
        ]),
      },
    };
    const page = await findLearnerBatchItemPage(prisma as never, batchRow as never, {
      limit: 2,
      after: 5,
    });
    expect(prisma.learner_batch_items.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        batch_id: BATCH,
        item_index: { gt: 5 },
      },
      orderBy: { item_index: 'asc' },
      take: 3,
    });
    expect(prisma.learner_batch_item_supersessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          batch_id: BATCH,
          item_index: { in: [0, 1] },
        },
        take: 40,
      }),
    );
    expect(page.data.map((d) => d.superseding_outcome)).toEqual(['withdrawn', null]);
    expect(page.meta).toEqual({ limit: 2, hasMore: true, nextAfter: 1 });
  });

  it('caps the limit at 100, defaults to 50 and skips supersession lookup on an empty page', async () => {
    const prisma = {
      learner_batch_items: { findMany: jest.fn().mockResolvedValue([]) },
      learner_batch_item_supersessions: { findMany: jest.fn() },
    };
    const capped = await findLearnerBatchItemPage(prisma as never, batchRow as never, { limit: 5000 });
    expect(prisma.learner_batch_items.findMany.mock.calls[0][0]).toMatchObject({
      take: 101,
      where: { item_index: { gt: -1 } },
    });
    expect(capped).toEqual({ data: [], meta: { limit: 100, hasMore: false, nextAfter: null } });
    await findLearnerBatchItemPage(prisma as never, batchRow as never, {});
    expect(prisma.learner_batch_items.findMany.mock.calls[1][0].take).toBe(51);
    expect(prisma.learner_batch_item_supersessions.findMany).not.toHaveBeenCalled();
  });
});
