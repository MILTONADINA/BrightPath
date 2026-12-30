import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-015 (BP-PROGRESSION-PROMOTE-001): one learner promoted through an
 * authorized, reasoned transition; evidence is evidence only; replay,
 * appeal and correction never decide automatically or rewrite history.
 */
describe('FR-015 promotion decision', () => {
  it('closes the prior membership as promoted and opens one referencing it', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const [active] = world.activeMemberships(learnerId);
    expect(active).toMatchObject({
      cohort_id: world.targetCohort.id,
      prior_membership_id: membershipId,
      decision_id: decision.id,
    });
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toMatchObject({
      status: 'closed',
      closed_reason: 'promoted',
    });
  });

  it('refuses a promotion with incomplete required evidence and changes nothing', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId, {
          evidence: { snapshot_ref: 's/1', components: [] },
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_EVIDENCE_INCOMPLETE,
    });
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
  });

  it('an appeal outcome must come from a different principal than the decider', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    world.grants.grant(
      world.ids.decider,
      'progression.appeal.review',
      world.ids.school,
    );
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const appeal = {
      kind: 'appeal_outcome' as const,
      outcome: 'upheld' as const,
      reason: 'Appeal reviewed',
      intent_id: randomUUID(),
    };
    await expect(
      world.corrections.correct(
        world.ids.tenant,
        world.ids.decider,
        decision.id,
        appeal,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_APPEAL_SAME_REVIEWER,
    });
    const recorded = await world.corrections.correct(
      world.ids.tenant,
      world.ids.reviewer,
      decision.id,
      {
        ...appeal,
        intent_id: randomUUID(),
      },
    );
    expect(recorded.outcome).toBe('upheld');
  });

  it('projects the reason only to the decider and reason readers', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const other = randomUUID();
    world.grants.grant(other, 'progression.promote', world.ids.school);
    const forOther = await world.reads.listDecisions(
      world.ids.tenant,
      other,
      {},
    );
    expect(forOther.data[0].reason).toBeNull();
    const forDecider = await world.reads.listDecisions(
      world.ids.tenant,
      world.ids.decider,
      {},
    );
    expect(forDecider.data[0].reason).toBeTruthy();
  });
});
