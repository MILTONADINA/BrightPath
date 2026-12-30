import { ForbiddenException } from '@nestjs/common';
import {
  assertLearnerBatchAuthority,
  batchNotFound,
  LEARNER_BATCH_CAPABILITY,
  loadScopedLearnerBatch,
} from './learner-batch-scope.helper';
import {
  findLearnerBatchItemPage,
  toLearnerBatchSummary,
} from './learner-batch-read.helper';
import {
  ACTOR,
  BATCH,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  YEAR,
} from './learner-batch.spec-helper';

const actor = { tenantId: TENANT, actorId: ACTOR };

const schoolCapabilityGrants = jest.fn();
jest.mock('../../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual(
    '../../auth/role-grants/school-capability-grants.helper',
  ),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));

/** Live grants of the batch capability at the given schools (the grant store's answer). */
function grantedAt(...schools: string[]) {
  schoolCapabilityGrants.mockResolvedValue(
    schools.map((organizationId) => ({
      organizationId,
      capability: LEARNER_BATCH_CAPABILITY,
    })),
  );
}

function prismaWith(batch: unknown = { id: BATCH }) {
  return {
    // A user_roles label must never be read: authority is the grant store (OWNER-GRANT-001).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    learner_batches: { findFirst: jest.fn().mockResolvedValue(batch) },
  };
}

describe('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 learner batch scope (grant store, never a role label)', () => {
  beforeEach(() => schoolCapabilityGrants.mockReset());

  it('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 a grant at the school admits it; the grant store is asked for the actor, tenant and capability only', async () => {
    grantedAt(SCHOOL);
    const prisma = prismaWith();
    await expect(
      assertLearnerBatchAuthority(prisma as never, actor, SCHOOL),
    ).resolves.toBeUndefined();
    expect(schoolCapabilityGrants).toHaveBeenCalledWith(prisma, {
      tenantId: TENANT,
      principalId: ACTOR,
      capabilities: [LEARNER_BATCH_CAPABILITY],
    });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 a grant at a sibling school, or no grant (a tenant-wide admin label included), is refused', async () => {
    grantedAt(OTHER_SCHOOL);
    await expect(
      assertLearnerBatchAuthority(prismaWith() as never, actor, SCHOOL),
    ).rejects.toBeInstanceOf(ForbiddenException);
    grantedAt();
    await expect(
      assertLearnerBatchAuthority(prismaWith() as never, actor, SCHOOL),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 a batch is loaded with tenant, id and the granted schools only', async () => {
    grantedAt(SCHOOL, OTHER_SCHOOL);
    const prisma = prismaWith();
    await loadScopedLearnerBatch(prisma as never, actor, BATCH);
    expect(prisma.learner_batches.findFirst).toHaveBeenCalledWith({
      where: {
        id: BATCH,
        tenant_id: TENANT,
        operation: 'learner-onboard',
        organization_id: { in: [OTHER_SCHOOL, SCHOOL].sort() },
      },
    });
  });

  it('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 a tenant-wide admin label never removes the school predicate', async () => {
    grantedAt(SCHOOL);
    const prisma = prismaWith();
    await loadScopedLearnerBatch(prisma as never, actor, BATCH);
    expect(
      prisma.learner_batches.findFirst.mock.calls[0][0].where,
    ).toHaveProperty('organization_id');
  });

  it('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 answers the same 404 for an unknown batch and for an actor with no grant', async () => {
    grantedAt(SCHOOL);
    const missing = prismaWith(null);
    await expect(
      loadScopedLearnerBatch(missing as never, actor, BATCH),
    ).rejects.toMatchObject({
      code: batchNotFound().code,
    });
    grantedAt();
    const noGrant = prismaWith();
    await expect(
      loadScopedLearnerBatch(noGrant as never, actor, BATCH),
    ).rejects.toMatchObject({
      code: batchNotFound().code,
    });
    expect(noGrant.learner_batches.findFirst).not.toHaveBeenCalled();
  });

  it('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 rethrows a grant-store failure rather than reading it as no grant', async () => {
    schoolCapabilityGrants.mockRejectedValue(new Error('db down'));
    await expect(
      loadScopedLearnerBatch(prismaWith() as never, actor, BATCH),
    ).rejects.toThrow('db down');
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
        findMany: jest
          .fn()
          .mockResolvedValue([itemRow(0), itemRow(1), itemRow(2)]),
      },
      learner_batch_item_supersessions: {
        findMany: jest.fn().mockResolvedValue([
          { item_index: 0, outcome: 'rejected' },
          { item_index: 0, outcome: 'withdrawn' },
        ]),
      },
    };
    const page = await findLearnerBatchItemPage(
      prisma as never,
      batchRow as never,
      {
        limit: 2,
        after: 5,
      },
    );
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
    expect(
      prisma.learner_batch_item_supersessions.findMany,
    ).toHaveBeenCalledWith(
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
    expect(page.data.map((d) => d.superseding_outcome)).toEqual([
      'withdrawn',
      null,
    ]);
    expect(page.meta).toEqual({ limit: 2, hasMore: true, nextAfter: 1 });
  });

  it('caps the limit at 100, defaults to 50 and skips supersession lookup on an empty page', async () => {
    const prisma = {
      learner_batch_items: { findMany: jest.fn().mockResolvedValue([]) },
      learner_batch_item_supersessions: { findMany: jest.fn() },
    };
    const capped = await findLearnerBatchItemPage(
      prisma as never,
      batchRow as never,
      { limit: 5000 },
    );
    expect(prisma.learner_batch_items.findMany.mock.calls[0][0]).toMatchObject({
      take: 101,
      where: { item_index: { gt: -1 } },
    });
    expect(capped).toEqual({
      data: [],
      pagination: 'LIVE_KEYSET',
      meta: { limit: 100, hasMore: false, nextAfter: null },
    });
    await findLearnerBatchItemPage(prisma as never, batchRow as never, {});
    expect(prisma.learner_batch_items.findMany.mock.calls[1][0].take).toBe(51);
    expect(
      prisma.learner_batch_item_supersessions.findMany,
    ).not.toHaveBeenCalled();
  });
});

describe('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 learner batch routes admit through the grant guard', () => {
  it('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 both batch controllers require the capability through SchoolCapabilityGuard, never a role label', () => {
    const { LearnerBatchController } =
      require('./learner-batch.controller') as typeof import('./learner-batch.controller');
    const { LearnerBatchSupersedeController } =
      require('./learner-batch-supersede.controller') as typeof import('./learner-batch-supersede.controller');
    const { SchoolCapabilityGuard } =
      require('../../auth/role-grants/school-capability.guard') as typeof import('../../auth/role-grants/school-capability.guard');
    const { RolesGuard } =
      require('../../auth/roles.guard') as typeof import('../../auth/roles.guard');

    for (const cls of [
      LearnerBatchController,
      LearnerBatchSupersedeController,
    ]) {
      const guards =
        (Reflect.getMetadata('__guards__', cls) as unknown[] | undefined) ?? [];
      expect(guards).toContain(SchoolCapabilityGuard);
      expect(guards).not.toContain(RolesGuard);
      expect(Reflect.getMetadata('schoolGrantCapability', cls)).toEqual([
        LEARNER_BATCH_CAPABILITY,
      ]);
      expect(Reflect.getMetadata('roles', cls)).toBeUndefined();
    }
  });
});
