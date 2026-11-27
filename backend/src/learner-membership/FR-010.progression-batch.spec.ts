import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  approvedBatchDecisions,
  batchBody,
  revokeDecision,
} from './testing/learner-membership-batch-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-010 (BP-CAND-0211): a batch applies only already approved decisions; each
 * item keeps a stable item intent and server effect id and an independent
 * outcome; failures, capacity, appeal and missing approval never default the
 * remainder or duplicate enrolment; no invoice is created.
 */
describe('FR-010 batches of approved decisions', () => {
  it('applies approved decisions with stable item intents and server effect ids', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 3);
    const result = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    expect(result.status).toBe('completed');
    expect(result.items.map((i) => i.item_intent_id)).toEqual(
      items.map((i) => i.item_intent_id),
    );
    expect(
      result.items.every(
        (i) => i.outcome === 'succeeded' && typeof i.effect_id === 'string',
      ),
    ).toBe(true);
    expect(result.invoices_created).toBe(0);
    for (const item of items)
      expect(world.activeMemberships(item.learnerId)).toHaveLength(1);
  });

  it('fails an item whose decision is not approved without touching the others', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 2);
    const { learnerId } = world.addLearner(['Immediate', 'Learner']);
    const immediate = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const result = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody([
        ...items,
        { decision_id: immediate.id, item_intent_id: randomUUID() },
      ]),
    );
    expect(result.status).toBe('completed_with_failures');
    expect(result.counts).toEqual({
      succeeded: 2,
      failed: 1,
      skipped: 0,
      not_applied: 0,
    });
    expect(result.items[2]).toMatchObject({
      outcome: 'failed',
      outcome_reason: 'decision_not_approved',
    });
  });

  it('fails an item whose decision was revoked by an appeal and never applies it', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 2);
    revokeDecision(world, items[0].decision_id);
    const result = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    expect(result.items.map((i) => i.outcome)).toEqual(['failed', 'succeeded']);
    expect(result.items[0].outcome_reason).toBe('decision_superseded');
    expect(world.activeMemberships(items[0].learnerId)[0].cohort_id).toBe(
      world.currentCohort.id,
    );
  });

  it('fails a capacity item independently and never places it in another cohort', async () => {
    const world = buildLearnerMembershipWorld({ capacity: 1 });
    const items = await approvedBatchDecisions(world, 2);
    const result = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    expect(result.items.map((i) => i.outcome)).toEqual(['succeeded', 'failed']);
    expect(result.items[1].outcome_reason).toBe('capacity');
    expect(world.activeMemberships(items[1].learnerId)[0].cohort_id).toBe(
      world.currentCohort.id,
    );
  });

  it('skips a decision already applied by an earlier batch with the earlier effect id', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 1);
    const first = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    const second = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody([
        { decision_id: items[0].decision_id, item_intent_id: randomUUID() },
      ]),
    );
    expect(second.items[0]).toMatchObject({
      outcome: 'skipped',
      effect_id: first.items[0].effect_id,
    });
    expect(world.activeMemberships(items[0].learnerId)).toHaveLength(1);
    expect(world.audits('progression.batch.item.skipped')).toHaveLength(1);
  });

  it('refuses a batch that names a decision outside the leaf with no partial effect', async () => {
    const world = buildLearnerMembershipWorld();
    await expect(
      world.batches.create(world.ids.tenant, world.ids.decider, {
        items: [{ decision_id: randomUUID(), item_intent_id: randomUUID() }],
        intent_id: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });
    expect(world.prisma.rows('progression_batches')).toHaveLength(0);
  });

  it('refuses an item intent already used by another batch', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 2);
    await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody([items[0]]),
    );
    await expect(
      world.batches.create(
        world.ids.tenant,
        world.ids.decider,
        batchBody([
          {
            decision_id: items[1].decision_id,
            item_intent_id: items[0].item_intent_id,
          },
        ]),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(world.prisma.rows('progression_batches')).toHaveLength(1);
  });

  it('a holder without progression.batch.apply cannot apply a batch', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 1);
    world.grants.revoke(world.ids.decider, 'progression.batch.apply');
    await expect(
      world.batches.create(
        world.ids.tenant,
        world.ids.decider,
        batchBody(items),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
  });

  it('never creates an invoice or touches finance models', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 2);
    await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    expect(
      [...world.prisma.touched].filter((m) => /invoice|payment|fee/.test(m)),
    ).toEqual([]);
  });
});
