import { randomUUID } from 'crypto';
import {
  approvedBatchDecisions,
  batchBody,
  revokeDecision,
} from '../testing/learner-membership-batch-fixture';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-CAND-0211 / FR-010: a batch applies only approved per-learner decisions,
 * each with a stable item intent, a server effect id and an independent outcome.
 */
describe('BP-CAND-0211 FR-010 batch of approved decisions', () => {
  it('BP-CAND-0211 FR-010: each item keeps its own intent id and its effect id is the membership it opened', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 4);
    const result = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    expect(result.items.map((i) => i.item_intent_id)).toEqual(
      items.map((i) => i.item_intent_id),
    );
    for (const [index, item] of items.entries()) {
      const effect = result.items[index].effect_id;
      const opened = world.prisma
        .rows('learner_memberships')
        .find((m) => m.id === effect);
      expect(opened).toMatchObject({
        learner_id: item.learnerId,
        status: 'active',
        decision_id: item.decision_id,
      });
      expect(
        world.prisma
          .rows('progression_decisions')
          .find((d) => d.id === item.decision_id),
      ).toMatchObject({
        status: 'effective',
        result_membership_id: effect,
      });
    }
    expect(new Set(result.items.map((i) => i.effect_id)).size).toBe(4);
  });

  it('BP-CAND-0211 FR-010: a full-cohort, an already-effective and a revoked item fail alone while the others apply and nothing defaults', async () => {
    const world = buildLearnerMembershipWorld({ capacity: 2 });
    const items = await approvedBatchDecisions(world, 2);
    const extra = world.addLearner(['Unapproved', 'Item']);
    const immediate = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(extra.learnerId),
    );
    const revokedLearner = world.addLearner(['Revoked', 'Item']);
    const revoked = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(revokedLearner.learnerId, { apply_mode: 'batch' }),
    );
    revokeDecision(world, revoked.id);
    const body = batchBody([
      ...items,
      { decision_id: immediate.id, item_intent_id: randomUUID() },
      { decision_id: revoked.id, item_intent_id: randomUUID() },
    ]);
    const result = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      body,
    );
    expect(result.items.map((i) => [i.outcome, i.outcome_reason])).toEqual([
      ['succeeded', null],
      ['failed', 'capacity'],
      ['failed', 'decision_not_approved'],
      ['failed', 'decision_superseded'],
    ]);
    expect(result.status).toBe('completed_with_failures');
    // The immediate decision took one place, so only one batch learner fits.
    // The failed capacity learner and the revoked learner stay where they were.
    expect(world.activeMemberships(items[1].learnerId)[0].cohort_id).toBe(
      world.currentCohort.id,
    );
    expect(world.activeMemberships(revokedLearner.learnerId)[0].cohort_id).toBe(
      world.currentCohort.id,
    );
    expect(world.activeMemberships(items[0].learnerId)[0].cohort_id).toBe(
      world.targetCohort.id,
    );
  });

  it('BP-CAND-0211 FR-010: re-applying a decision in a second batch with a new item intent duplicates no enrolment and reports the earlier effect', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 1);
    const first = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    const again = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody([{ ...items[0], item_intent_id: randomUUID() }]),
    );
    expect(again.items[0]).toMatchObject({
      outcome: 'skipped',
      effect_id: first.items[0].effect_id,
    });
    expect(world.activeMemberships(items[0].learnerId)).toHaveLength(1);
    expect(world.memberships(items[0].learnerId)).toHaveLength(2);
  });

  it('BP-CAND-0211 FR-010: a batch creates no invoice and touches no finance model, and every applied item has its own audit fact', async () => {
    const world = buildLearnerMembershipWorld();
    const items = await approvedBatchDecisions(world, 3);
    const result = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      batchBody(items),
    );
    expect(result.invoices_created).toBe(0);
    expect(
      [...world.prisma.touched].filter((m) =>
        /invoice|fee|payment|finance|ledger/.test(m),
      ),
    ).toEqual([]);
    const audits = world.audits('progression.batch.item.applied');
    expect(
      audits
        .map((a) => (a.changes as Record<string, unknown>).item_intent_id)
        .sort(),
    ).toEqual(items.map((i) => i.item_intent_id).sort());
  });
});
