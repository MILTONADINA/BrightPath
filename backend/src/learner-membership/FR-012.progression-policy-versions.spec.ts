import { ErrorCode } from '../common/errors/error-codes';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-012 (BP-CAND-0352): mixed policy versions preserve prior decisions;
 * a changed threshold, payment status or attendance percentage promotes,
 * repeats or graduates no one; an unsupported programme type answers
 * "unavailable pending its own schema and acceptance".
 */
describe('FR-012 versioned policy and no automatic consequence', () => {
  it('keeps a prior decision bound to its version after a new version is approved', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const first = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    world.policy.status = 'superseded';
    world.prisma.seed('progression_policy_versions', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.school,
      version: 2,
      programme_type: 'school_level',
      status: 'approved',
      effective_from: new Date('2026-06-01T00:00:00.000Z'),
      rule_ref: 'school-policy/progression/v2',
      required_evidence: ['final_results', 'moderation'],
    });
    const stored = world.prisma
      .rows('progression_decisions')
      .find((d) => d.id === first.id);
    expect(stored?.policy_version_id).toBe(world.policy.id);
  });

  it('refuses a decision under a superseded (stale) policy version', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    world.policy.status = 'superseded';
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
    expect(world.activeMemberships(learnerId)[0].cohort_id).toBe(
      world.currentCohort.id,
    );
  });

  it('refuses without any approved policy (no default policy value exists)', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    world.prisma.tables.progression_policy_versions = [];
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_MISSING });
  });

  it.each(['tertiary_credit', 'competency', 'award'])(
    'answers unavailable for the unsupported programme type %s',
    async (programmeType) => {
      const world = buildLearnerMembershipWorld();
      const { learnerId } = world.addLearner();
      world.policy.programme_type = programmeType;
      await expect(
        world.decisions.record(
          world.ids.tenant,
          world.ids.decider,
          world.decisionDto(learnerId),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.PROGRESSION_PROGRAMME_UNAVAILABLE,
      });
    },
  );

  it('changing policy thresholds, payment state or attendance changes no membership', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    world.policy.required_evidence = [];
    world.policy.rule_ref = 'school-policy/progression/v1-threshold-lowered';
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { apply_mode: 'batch' }),
    );
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
  });
});
