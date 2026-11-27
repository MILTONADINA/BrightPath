import { ErrorCode } from '../../common/errors/error-codes';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-CAND-0352 / FR-012: mixed policy versions keep prior decisions and
 * corrections; changed thresholds decide nothing; unsupported programme types
 * answer "unavailable".
 */
describe('BP-CAND-0352 FR-012 mixed policy versions', () => {
  const approveV2 = (world: ReturnType<typeof buildLearnerMembershipWorld>) => {
    world.policy.status = 'superseded';
    return world.prisma.seed('progression_policy_versions', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.school,
      version: 2,
      programme_type: 'school_level',
      status: 'approved',
      effective_from: new Date('2026-06-01T00:00:00.000Z'),
      rule_ref: 'school-policy/progression/v2',
      required_evidence: ['final_results'],
    });
  };

  it('BP-CAND-0352 FR-012: decisions taken under version 1 and version 2 each stay bound to their own version and read back that way', async () => {
    const world = buildLearnerMembershipWorld();
    const a = world.addLearner(['Ama', 'One']);
    const b = world.addLearner(['Kofi', 'Two']);
    const first = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(a.learnerId),
    );
    const v1 = world.policy.id as string;
    const v2 = approveV2(world);
    const second = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(b.learnerId, { policy_version_id: v2.id as string }),
    );
    const listed = await world.reads.listDecisions(
      world.ids.tenant,
      world.ids.decider,
      {},
    );
    const byId = Object.fromEntries(
      listed.data.map((d) => [d.id, d.policy_version_id]),
    );
    expect(byId).toEqual({ [first.id]: v1, [second.id]: v2.id });
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(world.addLearner().learnerId, {
          policy_version_id: v1,
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
  });

  it('BP-CAND-0352 FR-012: a correction after a new version is approved is appended and the original decision keeps its version and status', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    approveV2(world);
    const original = { ...world.prisma.rows('progression_decisions')[0] };
    const correction = await world.corrections.correct(
      world.ids.tenant,
      world.ids.decider,
      decision.id,
      {
        kind: 'correction',
        outcome: 'amended',
        reason: 'Notice reference recorded in error',
        intent_id: 'b6a1f1a2-8c1e-4d3f-9a55-3f4f3c8a1e11',
      },
    );
    expect(correction.outcome).toBe('amended');
    expect(world.prisma.rows('progression_decisions')[0]).toEqual(original);
    expect(
      world.prisma.rows('progression_decision_corrections')[0],
    ).toMatchObject({ decision_id: decision.id });
  });

  it('BP-CAND-0352 FR-012: editing the policy thresholds, evidence list or an effective date creates no decision and moves no learner', async () => {
    const world = buildLearnerMembershipWorld();
    const people = [world.addLearner(['A', 'A']), world.addLearner(['B', 'B'])];
    const before = people.map((p) =>
      world.memberships(p.learnerId).map((m) => ({ ...m })),
    );
    Object.assign(world.policy, {
      required_evidence: [],
      rule_ref: 'school-policy/progression/v1-edited',
      pass_mark: 0,
      min_attendance: 0,
    });
    await world.reads.listDecisions(world.ids.tenant, world.ids.decider, {});
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
    expect(people.map((p) => world.memberships(p.learnerId))).toEqual(before);
  });

  it.each(['tertiary_credit', 'competency', 'award', 'unknown_programme'])(
    'BP-CAND-0352 FR-012: %s answers unavailable pending its own schema and acceptance and changes nothing',
    async (programme) => {
      const world = buildLearnerMembershipWorld();
      const { learnerId, membershipId } = world.addLearner();
      world.policy.programme_type = programme;
      const error = await world.decisions
        .record(
          world.ids.tenant,
          world.ids.decider,
          world.decisionDto(learnerId),
        )
        .then(
          () => null,
          (e: Error & { code?: string }) => e,
        );
      expect(error?.code).toBe(ErrorCode.PROGRESSION_PROGRAMME_UNAVAILABLE);
      expect(error?.message).toMatch(
        /unavailable pending its own schema and acceptance/i,
      );
      expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
        membershipId,
      ]);
      expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
    },
  );
});
