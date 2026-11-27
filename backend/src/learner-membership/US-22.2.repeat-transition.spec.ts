import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * US-22.2 independent test: record repeat and promotion for one learner: one
 * outcome is effective and the other is refused, with the prior period retained.
 */
describe('US-22.2 record an authorized repeat transition', () => {
  it('one of repeat and promotion is effective, the other refused, the prior retained', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const repeat = world.decisionDto(learnerId, { kind: 'repeat' });
    const promote = world.decisionDto(learnerId, { kind: 'promote' });
    const effective = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      promote,
    );
    await expect(
      world.decisions.record(world.ids.tenant, world.ids.decider, repeat),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    expect(effective.status).toBe('effective');
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toMatchObject({
      status: 'closed',
      period_id: world.ids.periodNow,
    });
  });

  it('a later correction appends to the repeat and leaves exactly one effective membership', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const repeat = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'repeat' }),
    );
    const before = world.prisma
      .rows('progression_decisions')
      .map((d) => ({ ...d }));
    await world.corrections.correct(
      world.ids.tenant,
      world.ids.reviewer,
      repeat.id,
      {
        kind: 'appeal_outcome',
        outcome: 'upheld',
        reason: 'Appeal reviewed; repeat upheld',
        intent_id: randomUUID(),
      },
    );
    expect(world.prisma.rows('progression_decisions')).toEqual(before);
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    expect(world.activeMemberships(learnerId)[0]).toMatchObject({
      prior_membership_id: membershipId,
    });
  });

  it('a repeat binds the policy version in force; the decision under a newer version keeps the old one', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const repeat = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'repeat' }),
    );
    world.policy.status = 'superseded';
    world.prisma.seed('progression_policy_versions', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.school,
      version: 2,
      programme_type: 'school_level',
      status: 'approved',
      effective_from: new Date('2027-01-01T00:00:00.000Z'),
      rule_ref: 'school-policy/progression/v2',
      required_evidence: ['final_results'],
    });
    const history = await world.reads.history(
      world.ids.tenant,
      world.ids.decider,
      learnerId,
      {},
    );
    expect(
      history.decisions.find((d) => d.id === repeat.id)?.policy_version_id,
    ).toBe(world.policy.id);
  });
});
