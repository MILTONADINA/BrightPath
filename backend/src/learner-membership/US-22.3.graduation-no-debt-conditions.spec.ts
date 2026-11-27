import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * US-22.3 independent test: record graduation for a learner with unrelated
 * debt: completion is not blocked and no alumni flag or subscription is
 * created; with a missing required result the decision stays pending.
 */
describe('US-22.3 graduation without debt conditions or alumni side effects', () => {
  it('graduates without reading debt and creates no alumni artefact', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, {
        kind: 'graduate',
        target_cohort_id: undefined,
      }),
    );
    expect(decision.status).toBe('effective');
    const touched = [...world.prisma.touched];
    expect(
      touched.filter((m) =>
        /invoice|fee|balance|library|alumni|subscription|transcript/.test(m),
      ),
    ).toEqual([]);
  });

  it('stays pending with a missing required result', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, {
        kind: 'graduate',
        target_cohort_id: undefined,
        evidence: { snapshot_ref: 'snap/9', components: [] },
      }),
    );
    expect(decision.status).toBe('pending_prerequisites');
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
  });
});
