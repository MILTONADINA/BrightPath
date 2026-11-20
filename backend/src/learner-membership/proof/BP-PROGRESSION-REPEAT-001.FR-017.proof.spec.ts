import { randomUUID } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-PROGRESSION-REPEAT-001 / FR-017: one authorized repeat; concurrent
 * promotion, policy version and correction yield one effective outcome and the
 * prior period is retained.
 */
describe('BP-PROGRESSION-REPEAT-001 FR-017 repeat transition', () => {
  it.each([
    ['promote', 'repeat', 'promoted'],
    ['repeat', 'promote', 'repeated'],
  ] as const)(
    'BP-PROGRESSION-REPEAT-001 FR-017: %s taking effect first makes the later %s refused, with one effective membership and the prior period retained',
    async (first, second, reason) => {
      const world = buildLearnerMembershipWorld();
      const { learnerId, membershipId } = world.addLearner();
      const sourceDto = world.decisionDto(learnerId, { kind: first });
      await world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        sourceDto,
      );
      await expect(
        world.decisions.record(
          world.ids.tenant,
          world.ids.decider,
          world.decisionDto(learnerId, {
            kind: second,
            source_membership_id: membershipId,
          }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
      });
      expect(world.activeMemberships(learnerId)).toHaveLength(1);
      expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
      expect(
        world.memberships(learnerId).find((m) => m.id === membershipId),
      ).toMatchObject({
        status: 'closed',
        closed_reason: reason,
        period_id: world.ids.periodNow,
        cohort_id: world.currentCohort.id,
      });
    },
  );

  it('BP-PROGRESSION-REPEAT-001 FR-017: with the fake unique indexes disabled the application guards alone refuse a repeat after a promotion', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    world.prisma.enforceUniqueIndexes = false;
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'promote' }),
    );
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId, {
          kind: 'repeat',
          source_membership_id: membershipId,
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
  });

  it('BP-PROGRESSION-REPEAT-001 FR-017: the repeat closes the prior period as repeated and the repeat membership references it and the decision', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'repeat' }),
    );
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toMatchObject({
      status: 'closed',
      closed_reason: 'repeated',
      closed_by_decision_id: decision.id,
    });
    expect(world.activeMemberships(learnerId)[0]).toMatchObject({
      prior_membership_id: membershipId,
      decision_id: decision.id,
    });
    expect(world.prisma.rows('progression_decisions')[0]).toMatchObject({
      kind: 'repeat',
      policy_version_id: world.policy.id,
    });
  });

  it('BP-PROGRESSION-REPEAT-001 FR-017: a correction of a repeat is appended, keeps the policy version and the retained prior period, and does not reopen it', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'repeat' }),
    );
    world.policy.status = 'superseded';
    const memberships = world.memberships(learnerId).map((m) => ({ ...m }));
    await world.corrections.correct(
      world.ids.tenant,
      world.ids.decider,
      decision.id,
      {
        kind: 'correction',
        outcome: 'amended',
        reason: 'Appeal route reference corrected',
        intent_id: randomUUID(),
      },
    );
    expect(world.memberships(learnerId)).toEqual(memberships);
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId)?.status,
    ).toBe('closed');
    expect(
      world.prisma.rows('progression_decisions')[0].policy_version_id,
    ).toBe(world.policy.id);
  });

  it('BP-PROGRESSION-REPEAT-001 FR-017: a repeat is refused without its own capability and records notice and appeal references', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    world.grants.revoke(world.ids.decider, 'progression.repeat');
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId, { kind: 'repeat' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(world.activeMemberships(learnerId)[0].cohort_id).toBe(
      world.currentCohort.id,
    );
    world.grants.grant(
      world.ids.decider,
      'progression.repeat',
      world.ids.school,
    );
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'repeat' }),
    );
    expect(world.prisma.rows('progression_decisions')[0]).toMatchObject({
      notice_ref: 'notice/2027/1',
      appeal_ref: 'appeal/route/1',
    });
  });
});
