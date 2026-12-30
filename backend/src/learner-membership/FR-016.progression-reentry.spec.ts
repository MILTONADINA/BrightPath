import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  reentryDto,
  withdrawnLearner,
} from './testing/learner-membership-reentry-fixture';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-016 (BP-PROGRESSION-REENTER-001): re-entry creates a new membership that
 * references, but never reopens or overwrites, the prior one; identity, school,
 * period, capacity and relationships are revalidated; no grant is inherited.
 */
describe('FR-016 re-entry as a new membership', () => {
  it('creates a new active membership referencing the unchanged prior one', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const prior = {
      ...world.prisma
        .rows('learner_memberships')
        .find((m) => m.id === priorMembershipId),
    };
    const reentry = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    const [active] = world.activeMemberships(learnerId);
    expect(active).toMatchObject({
      id: reentry.effect_id,
      prior_membership_id: priorMembershipId,
      origin: 'reentry',
    });
    expect(
      world.prisma
        .rows('learner_memberships')
        .find((m) => m.id === priorMembershipId),
    ).toEqual(prior);
    expect(world.audits('membership.reentered')).toHaveLength(1);
  });

  it('refuses a prior membership that did not end by withdrawal or graduation', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        world.ids.decider,
        reentryDto(world, learnerId, membershipId),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_REENTRY_PRIOR_INVALID,
    });
  });

  it('refuses re-entry into a full cohort (capacity revalidated)', async () => {
    const world = buildLearnerMembershipWorld({ capacity: 0 });
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        world.ids.decider,
        reentryDto(world, learnerId, priorMembershipId),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_CAPACITY_EXCEEDED });
    expect(world.activeMemberships(learnerId)).toHaveLength(0);
  });

  it('refuses a period/cohort that is no longer published', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    world.targetCohort.status = 'archived';
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        world.ids.decider,
        reentryDto(world, learnerId, priorMembershipId),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_COHORT_UNAVAILABLE });
  });

  it('refuses a learner removed from the school (identity revalidated)', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const learner = world.prisma
      .rows('students')
      .find((s) => s.id === learnerId);
    Object.assign(learner ?? {}, { deleted_at: new Date() });
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        world.ids.decider,
        reentryDto(world, learnerId, priorMembershipId),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });
  });

  it('copies no guardian, payer or relationship rows', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    expect(world.prisma.rows('student_guardians')).toHaveLength(0);
  });

  it('a second concurrent re-entry cannot yield two active memberships', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        world.ids.decider,
        reentryDto(world, learnerId, priorMembershipId, {
          intent_id: randomUUID(),
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });
  it('reports what it revalidated and that no relationship was inherited', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const reentry = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    expect(reentry.revalidation).toEqual({
      identity: 'verified',
      school: 'verified',
      period: 'verified',
      capacity: 'verified',
      relationships: 'not_inherited',
    });
  });

  it('never re-enters twice from the same prior membership, even after a later withdrawal', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const first = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    const second = world.prisma
      .rows('learner_memberships')
      .find((m) => m.id === first.effect_id);
    Object.assign(second ?? {}, {
      status: 'closed',
      closed_reason: 'withdrawn',
    });
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        world.ids.decider,
        reentryDto(world, learnerId, priorMembershipId),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    const third = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, first.effect_id),
    );
    expect(world.activeMemberships(learnerId)).toEqual([
      expect.objectContaining({ id: third.effect_id }),
    ]);
  });

  it('refuses a policy version that is not the approved one in force', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    world.policy.status = 'draft';
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        world.ids.decider,
        reentryDto(world, learnerId, priorMembershipId),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
    expect(world.prisma.rows('progression_reentries')).toHaveLength(0);
  });

  it('a sibling leaf cannot re-enter the learner', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const sibling = randomUUID();
    world.grants.grant(sibling, 'progression.reenter', world.ids.sibling);
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        sibling,
        reentryDto(world, learnerId, priorMembershipId),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });
  });

  it('replays the same intent to the same re-entry without a second membership', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const dto = reentryDto(world, learnerId, priorMembershipId);
    const first = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const again = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    expect(again).toEqual(first);
    expect(world.memberships(learnerId)).toHaveLength(2);
  });
});
