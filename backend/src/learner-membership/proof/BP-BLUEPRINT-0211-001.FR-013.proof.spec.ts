import { randomUUID } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  approvedBatchDecisions,
  batchBody,
  crashOnMembershipInsert,
} from '../testing/learner-membership-batch-fixture';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-BLUEPRINT-0211-001 / FR-013 (acceptance BP-BLUEPRINT-0211-AC-001): an
 * interrupted batch resumes with stable item identities, defaults nothing,
 * duplicates nothing and audits each learner atomically.
 */
describe('BP-BLUEPRINT-0211-001 FR-013 interrupted progression batch', () => {
  it('BP-BLUEPRINT-0211-001 FR-013: resuming keeps every item intent id and the already issued effect ids, and the remainder follows its own decision', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 6);
    const body = batchBody(items);
    const restore = crashOnMembershipInsert(world, 3);
    await expect(
      world.batches.create(world.ids.tenant, world.ids.decider, body),
    ).rejects.toThrow('process interrupted');
    restore();
    const batchId = world.prisma.rows('progression_batches')[0].id as string;
    const interrupted = await world.batches.get(
      world.ids.tenant,
      world.ids.decider,
      batchId,
    );
    expect(interrupted.status).toBe('interrupted');
    expect(interrupted.counts).toEqual({
      succeeded: 2,
      failed: 0,
      skipped: 0,
      not_applied: 4,
    });
    const issued = interrupted.items
      .filter((i) => i.outcome === 'succeeded')
      .map((i) => [i.item_intent_id, i.effect_id]);
    // Nothing is defaulted while interrupted: the 4 unapplied learners are still in the source cohort.
    for (const item of items.slice(2))
      expect(world.activeMemberships(item.learnerId)[0].cohort_id).toBe(
        world.currentCohort.id,
      );

    const resumed = await world.batches.resume(
      world.ids.tenant,
      world.ids.decider,
      batchId,
    );
    expect(resumed.items.map((i) => i.item_intent_id)).toEqual(
      items.map((i) => i.item_intent_id),
    );
    expect(
      resumed.items.slice(0, 2).map((i) => [i.item_intent_id, i.effect_id]),
    ).toEqual(issued);
    expect(resumed.counts).toEqual({
      succeeded: 6,
      failed: 0,
      skipped: 0,
      not_applied: 0,
    });
    for (const item of items) {
      expect(world.activeMemberships(item.learnerId)).toHaveLength(1);
      expect(world.memberships(item.learnerId)).toHaveLength(2);
    }
  });

  it('BP-BLUEPRINT-0211-001 FR-013: an audit failure on one item rolls that item membership back, records no outcome and leaves earlier items intact', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 3);
    let audits = 0;
    world.prisma.beforeCreate = (table) => {
      if (table !== 'audit_logs') return;
      audits += 1;
      if (audits === 2) throw new Error('audit store down');
    };
    await expect(
      world.batches.create(
        world.ids.tenant,
        world.ids.decider,
        batchBody(items),
      ),
    ).rejects.toThrow('audit store down');
    world.prisma.beforeCreate = undefined;
    const stored = world.prisma.rows('progression_batch_items');
    expect(stored.filter((i) => i.outcome === 'succeeded')).toHaveLength(1);
    expect(world.audits('progression.batch.item.applied')).toHaveLength(1);
    expect(world.activeMemberships(items[1].learnerId)[0].cohort_id).toBe(
      world.currentCohort.id,
    );
    expect(world.memberships(items[1].learnerId)).toHaveLength(1);
    const batchId = world.prisma.rows('progression_batches')[0].id as string;
    const resumed = await world.batches.resume(
      world.ids.tenant,
      world.ids.decider,
      batchId,
    );
    expect(resumed.counts.succeeded).toBe(3);
    expect(world.audits('progression.batch.item.applied')).toHaveLength(3);
  });

  it('BP-BLUEPRINT-0211-001 FR-013: resuming repeatedly after completion adds no membership, no audit fact and no invoice', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 2);
    const done = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    const memberships = world.prisma.rows('learner_memberships').length;
    const audits = world.prisma.rows('audit_logs').length;
    const batchId = world.prisma.rows('progression_batches')[0].id as string;
    for (let i = 0; i < 3; i += 1) {
      const again = await world.batches.resume(
        world.ids.tenant,
        world.ids.decider,
        batchId,
      );
      expect(again.items.map((x) => x.effect_id)).toEqual(
        done.items.map((x) => x.effect_id),
      );
      expect(again.invoices_created).toBe(0);
    }
    expect(world.prisma.rows('learner_memberships')).toHaveLength(memberships);
    expect(world.prisma.rows('audit_logs')).toHaveLength(audits);
  });

  it('BP-BLUEPRINT-0211-001 FR-013: a batch resubmitted with a new batch intent but an already used item intent is refused and registers nothing', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 2);
    await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    const items2 = await approvedBatchDecisions(world, 1);
    await expect(
      world.batches.create(world.ids.tenant, world.ids.decider, {
        items: [
          {
            decision_id: items2[0].decision_id,
            item_intent_id: items[0].item_intent_id,
          },
        ],
        intent_id: randomUUID(),
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(world.prisma.rows('progression_batches')).toHaveLength(1);
    expect(world.activeMemberships(items2[0].learnerId)[0].cohort_id).toBe(
      world.currentCohort.id,
    );
  });
});
