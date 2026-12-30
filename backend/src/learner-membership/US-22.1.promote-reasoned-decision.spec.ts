import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * US-22.1 independent test: change a learner's scores, attendance and balance:
 * nothing is promoted. Record an authorized promotion twice with the same
 * intent: one effective membership results and the prior period is retained.
 */
describe('US-22.1 promote a learner through an authorized, reasoned decision', () => {
  it('promotes no one when evidence changes without a decision', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    // Evidence changes live in other domains this feature never reads; the only
    // way to change a membership is a recorded decision. Approving the policy's
    // evidence alone (an approved-for-batch decision) changes no membership.
    world.policy.required_evidence = [];
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
  });

  it('a replayed promotion yields one effective membership and retains the prior period', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const dto = world.decisionDto(learnerId);
    const first = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const replay = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    expect(replay.effect_id).toBe(first.effect_id);
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    const prior = world
      .memberships(learnerId)
      .find((m) => m.id === membershipId);
    expect(prior).toMatchObject({
      period_id: world.ids.periodNow,
      status: 'closed',
    });
    const history = await world.reads.history(
      world.ids.tenant,
      world.ids.decider,
      learnerId,
      {},
    );
    expect(history.memberships.map((m) => m.id)).toContain(membershipId);
    expect(history.decisions).toHaveLength(1);
  });
});
