import { randomUUID } from 'crypto';
import type { LearnerMembershipWorld } from './learner-membership-world';

/** Records `count` learners each with an approved (apply_mode=batch) promotion. */
export async function approvedBatchDecisions(
  world: LearnerMembershipWorld,
  count: number,
) {
  const items: {
    decision_id: string;
    item_intent_id: string;
    learnerId: string;
  }[] = [];
  for (let index = 0; index < count; index += 1) {
    const { learnerId } = world.addLearner([`Learner${index}`, 'Batch']);
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { apply_mode: 'batch' }),
    );
    items.push({
      decision_id: decision.id,
      item_intent_id: randomUUID(),
      learnerId,
    });
  }
  return items;
}

/** Makes the Nth membership insert (1-based) throw a non-domain error, like a dying process. */
export function crashOnMembershipInsert(
  world: LearnerMembershipWorld,
  nth: number,
) {
  let inserts = 0;
  world.prisma.beforeCreate = (table) => {
    if (table !== 'learner_memberships') return;
    inserts += 1;
    if (inserts === nth) throw new Error('process interrupted');
  };
  return () => {
    world.prisma.beforeCreate = undefined;
  };
}

/** Appends a revoking correction to a decision, as an upheld appeal against it would. */
export function revokeDecision(
  world: LearnerMembershipWorld,
  decisionId: string,
) {
  world.prisma.seed('progression_decision_corrections', {
    tenant_id: world.ids.tenant,
    organization_id: world.ids.school,
    decision_id: decisionId,
    kind: 'appeal_outcome',
    outcome: 'revoked',
    reason: 'Appeal upheld',
    replacement_decision_id: null,
    original_decided_by: world.ids.decider,
    decided_by: world.ids.reviewer,
    intent_id: randomUUID(),
  });
}

export const batchBody = (
  items: { decision_id: string; item_intent_id: string }[],
) => ({
  items: items.map(({ decision_id, item_intent_id }) => ({
    decision_id,
    item_intent_id,
  })),
  intent_id: randomUUID(),
});
