import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-014 (BP-PROGRESSION-GRADUATE-001): one authorized graduation; incomplete or
 * contested prerequisites stay pending; replay and correction preserve the
 * issued decision; unrelated debt or library custody never blocks completion;
 * no transcript, GPA, alumni or subscription side effect.
 */
describe('FR-014 graduation decision', () => {
  const graduate = { kind: 'graduate' as const, target_cohort_id: undefined };

  it('closes the membership as graduated and opens no new membership', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, graduate),
    );
    expect(decision.status).toBe('effective');
    expect(world.activeMemberships(learnerId)).toHaveLength(0);
    expect(world.memberships(learnerId)).toEqual([
      expect.objectContaining({
        id: membershipId,
        status: 'closed',
        closed_reason: 'graduated',
      }),
    ]);
  });

  it.each(['unpublished', 'contested', 'missing'])(
    'stays pending when a required result is %s',
    async (state) => {
      const world = buildLearnerMembershipWorld();
      const { learnerId, membershipId } = world.addLearner();
      const decision = await world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId, {
          ...graduate,
          evidence: {
            snapshot_ref: 'snap/2',
            components: [
              {
                key: 'final_results',
                state: state as 'missing',
                version_ref: 'r/2',
              },
            ],
          },
        }),
      );
      expect(decision.status).toBe('pending_prerequisites');
      expect(decision.effect_id).toBeNull();
      expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
        membershipId,
      ]);
    },
  );

  it('does not consult debt, library custody, transcripts, GPA or alumni models', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, graduate),
    );
    const touched = [...world.prisma.touched];
    expect(
      touched.filter((m) =>
        /invoice|fee|library|transcript|gpa|alumni|subscription/.test(m),
      ),
    ).toEqual([]);
  });

  it('a correction is appended and the issued decision is preserved', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, graduate),
    );
    const before = { ...world.prisma.rows('progression_decisions')[0] };
    await world.corrections.correct(
      world.ids.tenant,
      world.ids.decider,
      decision.id,
      {
        kind: 'correction',
        outcome: 'amended',
        reason: 'Effective date recorded in error',
        intent_id: '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',
      },
    );
    expect(world.prisma.rows('progression_decisions')[0]).toEqual(before);
    expect(world.prisma.rows('progression_decision_corrections')).toHaveLength(
      1,
    );
  });
});
