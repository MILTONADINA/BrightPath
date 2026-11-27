import { randomUUID } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-PROGRESSION-PROMOTE-001 / FR-015: one reasoned, authorized promotion;
 * evidence is evidence only; replay, appeal and correction never decide
 * automatically nor rewrite history.
 */
describe('BP-PROGRESSION-PROMOTE-001 FR-015 promotion transition', () => {
  it('BP-PROGRESSION-PROMOTE-001 FR-015: a second promotion of the same source membership under a new intent is refused and exactly one membership is effective', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const dto = world.decisionDto(learnerId);
    const first = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    await expect(
      world.decisions.record(world.ids.tenant, world.ids.decider, {
        ...dto,
        intent_id: randomUUID(),
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      first.effect_id,
    ]);
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toMatchObject({ closed_reason: 'promoted' });
  });

  it('BP-PROGRESSION-PROMOTE-001 FR-015: with the fake unique indexes disabled the application guards alone refuse a second promotion of the same source', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    world.prisma.enforceUniqueIndexes = false;
    const dto = world.decisionDto(learnerId);
    await world.decisions.record(world.ids.tenant, world.ids.decider, dto);
    await expect(
      world.decisions.record(world.ids.tenant, world.ids.decider, {
        ...dto,
        intent_id: randomUUID(),
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });

  it('BP-PROGRESSION-PROMOTE-001 FR-015: an upheld appeal and a revoking correction append rows and rewrite neither the decision nor either membership', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const decisions = world.prisma
      .rows('progression_decisions')
      .map((r) => ({ ...r }));
    const memberships = world.memberships(learnerId).map((r) => ({ ...r }));
    await world.corrections.correct(
      world.ids.tenant,
      world.ids.reviewer,
      decision.id,
      {
        kind: 'appeal_outcome',
        outcome: 'upheld',
        reason: 'Appeal reviewed',
        intent_id: randomUUID(),
      },
    );
    await world.corrections.correct(
      world.ids.tenant,
      world.ids.decider,
      decision.id,
      {
        kind: 'correction',
        outcome: 'revoked',
        reason: 'Decided against the wrong learner record',
        intent_id: randomUUID(),
      },
    );
    expect(world.prisma.rows('progression_decisions')).toEqual(decisions);
    expect(world.memberships(learnerId)).toEqual(memberships);
    expect(
      world.prisma
        .rows('progression_decision_corrections')
        .map((c) => c.outcome),
    ).toEqual(['upheld', 'revoked']);
  });

  it('BP-PROGRESSION-PROMOTE-001 FR-015: an evidence component not approved is refused, the accepted decision records the exact evidence, and a later stale programme rule is refused', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId, {
          evidence: {
            snapshot_ref: 's/1',
            components: [
              { key: 'final_results', state: 'contested', version_ref: 'r/1' },
            ],
          },
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_EVIDENCE_INCOMPLETE,
    });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
    const ok = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    expect(
      world.prisma.rows('progression_decisions').find((d) => d.id === ok.id),
    ).toMatchObject({
      evidence_snapshot_ref: 'evidence/snapshot/1',
      evidence_components: [
        { key: 'final_results', state: 'approved', version_ref: 'results/v3' },
      ],
      policy_version_id: world.policy.id,
    });
    const next = world.addLearner(['Stale', 'Rule']);
    // The refused decision rolled the fake store back, so address the live row.
    Object.assign(world.prisma.rows('progression_policy_versions')[0], {
      status: 'superseded',
    });
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(next.learnerId),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT,
    });
    expect(world.activeMemberships(next.learnerId).map((m) => m.id)).toEqual([
      next.membershipId,
    ]);
  });

  it('BP-PROGRESSION-PROMOTE-001 FR-015: the promoted learner membership references the prior one, starts on the effective date and copies no guardian or payer relationship', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    world.prisma.seed('student_guardians', {
      tenant_id: world.ids.tenant,
      student_id: learnerId,
      guardians: { tenant_id: world.ids.tenant, user_id: randomUUID() },
    });
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const [active] = world.activeMemberships(learnerId);
    expect(active).toMatchObject({
      prior_membership_id: membershipId,
      period_id: world.ids.periodNext,
      status: 'active',
    });
    expect((active.effective_from as Date).toISOString().slice(0, 10)).toBe(
      '2027-01-11',
    );
    expect(world.prisma.rows('student_guardians')).toHaveLength(1);
  });
});
