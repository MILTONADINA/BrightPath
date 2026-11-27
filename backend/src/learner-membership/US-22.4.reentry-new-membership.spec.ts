import { randomUUID } from 'crypto';
import {
  reentryDto,
  withdrawnLearner,
} from './testing/learner-membership-reentry-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * US-22.4 independent test: re-enter a withdrawn learner: a new membership is
 * created and the old one is unchanged; a concurrent promotion cannot yield a
 * contradictory state.
 */
describe('US-22.4 re-enter after withdrawal as a new membership', () => {
  it('creates a new membership and leaves the withdrawn one unchanged', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const before = {
      ...world.prisma
        .rows('learner_memberships')
        .find((m) => m.id === priorMembershipId),
    };
    const reentry = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    expect(reentry.effect_id).not.toBe(priorMembershipId);
    expect(
      world.prisma
        .rows('learner_memberships')
        .find((m) => m.id === priorMembershipId),
    ).toEqual(before);
  });

  it('a promotion decided on the withdrawn membership cannot take effect', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId, {
          source_membership_id: priorMembershipId,
          intent_id: randomUUID(),
        }),
      ),
    ).rejects.toMatchObject({ code: 'PROGRESSION.TRANSITION.CONFLICT' });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });
});
