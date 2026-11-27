import { ErrorCode } from '../common/errors/error-codes';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-017 (BP-PROGRESSION-REPEAT-001): one authorized repeat; a repeat and a
 * promotion decided on the same membership resolve to exactly one effective
 * outcome (compare-and-set on the source membership) with the prior retained.
 */
describe('FR-017 repeat decision', () => {
  it('closes the prior membership as repeated and opens the repeat membership', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'repeat' }),
    );
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toMatchObject({
      status: 'closed',
      closed_reason: 'repeated',
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });

  it('refuses a promotion decided on the membership a repeat already closed', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const repeat = world.decisionDto(learnerId, { kind: 'repeat' });
    const promote = world.decisionDto(learnerId, { kind: 'promote' });
    expect(promote.source_membership_id).toBe(membershipId);

    await world.decisions.record(world.ids.tenant, world.ids.decider, repeat);
    await expect(
      world.decisions.record(world.ids.tenant, world.ids.decider, promote),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.memberships(learnerId)).toHaveLength(2);
  });

  it('refuses an approved batch repeat when a promotion took effect first', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const repeat = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'repeat', apply_mode: 'batch' }),
    );
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const batch = await world.batches.create(
      world.ids.tenant,
      world.ids.decider,
      {
        items: [
          {
            decision_id: repeat.id,
            item_intent_id: '0f8fad5b-d9cb-469f-a165-70867728950e',
          },
        ],
        intent_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      },
    );
    expect(batch.items[0]).toMatchObject({
      outcome: 'failed',
      outcome_reason: 'conflict',
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });
});
