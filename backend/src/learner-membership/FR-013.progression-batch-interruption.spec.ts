import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  approvedBatchDecisions,
  crashOnMembershipInsert,
} from './testing/learner-membership-batch-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-013 (BP-BLUEPRINT-0211-AC-001): interrupt after some approved transitions
 * and resume: stable per-item intent/effect identities, no defaulted remainder,
 * no duplicate membership, no implicit invoice, mixed outcomes reported and an
 * atomic per-item audit fact.
 */
describe('FR-013 interrupted batch resumes from stored item outcomes', () => {
  it('resumes a batch interrupted after 20 of 50 without repeating the first 20', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 50);
    const body = {
      items: items.map(({ decision_id, item_intent_id }) => ({
        decision_id,
        item_intent_id,
      })),
      intent_id: randomUUID(),
    };
    const restore = crashOnMembershipInsert(world, 21);
    await expect(
      world.batches.create(world.ids.tenant, world.ids.decider, body),
    ).rejects.toThrow('process interrupted');
    restore();

    const stored = world.prisma.rows('progression_batch_items');
    expect(stored.filter((i) => i.outcome === 'succeeded')).toHaveLength(20);
    expect(
      stored.filter((i) => i.outcome === null || i.outcome === undefined),
    ).toHaveLength(30);
    const firstEffects = stored
      .filter((i) => i.outcome === 'succeeded')
      .map((i) => i.effect_id);

    const batchId = world.prisma.rows('progression_batches')[0].id as string;
    const resumed = await world.batches.resume(
      world.ids.tenant,
      world.ids.decider,
      batchId,
    );
    expect(resumed.status).toBe('completed');
    expect(resumed.items.slice(0, 20).map((i) => i.effect_id)).toEqual(
      firstEffects,
    );
    for (const item of items) {
      expect(world.activeMemberships(item.learnerId)).toHaveLength(1);
      expect(world.activeMemberships(item.learnerId)[0].cohort_id).toBe(
        world.targetCohort.id,
      );
    }
    expect(world.audits('progression.batch.item.applied')).toHaveLength(50);
    expect(resumed.invoices_created).toBe(0);
  });

  it('replaying the create intent after interruption runs only unapplied items', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 5);
    const body = {
      items: items.map(({ decision_id, item_intent_id }) => ({
        decision_id,
        item_intent_id,
      })),
      intent_id: randomUUID(),
    };
    const restore = crashOnMembershipInsert(world, 3);
    await expect(
      world.batches.create(world.ids.tenant, world.ids.decider, body),
    ).rejects.toThrow();
    restore();
    const replay = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      body,
    );
    expect(replay.counts).toEqual({
      succeeded: 5,
      failed: 0,
      skipped: 0,
      not_applied: 0,
    });
    expect(world.prisma.rows('progression_batches')).toHaveLength(1);
    expect(
      world.prisma
        .rows('learner_memberships')
        .filter((m) => m.status === 'active'),
    ).toHaveLength(5);
  });

  it('reports mixed outcomes when the cohort fills mid-batch', async () => {
    const world = buildLearnerMembershipWorld({ capacity: 3 });
    const items = await approvedBatchDecisions(world, 5);
    const result = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      {
        items: items.map(({ decision_id, item_intent_id }) => ({
          decision_id,
          item_intent_id,
        })),
        intent_id: randomUUID(),
      },
    );
    expect(result.counts).toEqual({
      succeeded: 3,
      failed: 2,
      skipped: 0,
      not_applied: 0,
    });
    expect(world.audits('progression.batch.item.failed')).toHaveLength(2);
  });
  it('reports an interrupted batch with its not-applied items and never defaults them', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 4);
    const restore = crashOnMembershipInsert(world, 2);
    await expect(
      world.batches.create(world.ids.tenant, world.ids.decider, {
        items: items.map(({ decision_id, item_intent_id }) => ({
          decision_id,
          item_intent_id,
        })),
        intent_id: randomUUID(),
      }),
    ).rejects.toThrow();
    restore();
    const batchId = world.prisma.rows('progression_batches')[0].id as string;
    const read = await world.batches.get(
      world.ids.tenant,
      world.ids.decider,
      batchId,
    );
    expect(read.status).toBe('interrupted');
    expect(read.counts).toEqual({
      succeeded: 1,
      failed: 0,
      skipped: 0,
      not_applied: 3,
    });
    for (const item of items.slice(1)) {
      expect(world.activeMemberships(item.learnerId)[0].cohort_id).toBe(
        world.currentCohort.id,
      );
    }
  });

  it('a resume of a finished batch applies nothing and writes no second audit', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 3);
    const created = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      {
        items: items.map(({ decision_id, item_intent_id }) => ({
          decision_id,
          item_intent_id,
        })),
        intent_id: randomUUID(),
      },
    );
    const resumed = await world.batches.resume(
      world.ids.tenant,
      world.ids.decider,
      created.id,
    );
    expect(resumed.items).toEqual(created.items);
    expect(world.audits('progression.batch.item.applied')).toHaveLength(3);
  });

  it('a sibling leaf cannot resume or read the batch', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 1);
    const created = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      {
        items: items.map(({ decision_id, item_intent_id }) => ({
          decision_id,
          item_intent_id,
        })),
        intent_id: randomUUID(),
      },
    );
    const sibling = randomUUID();
    world.grants.grant(sibling, 'progression.batch.apply', world.ids.sibling);
    await expect(
      world.batches.resume(world.ids.tenant, sibling, created.id),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    });
    await expect(
      world.batches.get(world.ids.tenant, sibling, created.id),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    });
  });
});
