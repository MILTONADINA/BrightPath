import { randomUUID } from 'crypto';
import {
  approvedBatchDecisions,
  crashOnMembershipInsert,
} from './testing/learner-membership-batch-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * US-22.5 independent test: interrupt a 50-learner batch after 20 transitions
 * and resume: the first 20 are not repeated, the remaining 30 follow their own
 * approved decisions, mixed outcomes are reported and no invoices appear.
 */
describe('US-22.5 batches keep independent per-learner outcomes under interruption', () => {
  it('resumes 30 of 50 after an interruption at 20 with a capacity change in between', async () => {
    const world = buildLearnerMembershipWorld({ capacity: 45 });
    const items = await approvedBatchDecisions(world, 50);
    const restore = crashOnMembershipInsert(world, 21);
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
    const appliedBefore = world.prisma
      .rows('progression_batch_items')
      .filter((i) => i.outcome === 'succeeded')
      .map((i) => `${i.item_intent_id}:${i.effect_id}`);
    expect(appliedBefore).toHaveLength(20);

    const resumed = await world.batches.resume(
      world.ids.tenant,
      world.ids.decider,
      batchId,
    );
    expect(resumed.counts).toEqual({
      succeeded: 45,
      failed: 5,
      skipped: 0,
      not_applied: 0,
    });
    expect(resumed.status).toBe('completed_with_failures');
    const appliedAfter = resumed.items
      .filter((i) => i.outcome === 'succeeded')
      .map((i) => `${i.item_intent_id}:${i.effect_id}`);
    expect(appliedAfter.slice(0, 20)).toEqual(appliedBefore);
    expect(
      world.prisma
        .rows('learner_memberships')
        .filter((m) => m.status === 'active'),
    ).toHaveLength(50);
    expect(resumed.invoices_created).toBe(0);
  });
});
