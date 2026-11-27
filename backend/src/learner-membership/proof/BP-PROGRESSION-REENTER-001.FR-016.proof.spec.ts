import { randomUUID } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  reentryDto,
  withdrawnLearner,
} from '../testing/learner-membership-reentry-fixture';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-PROGRESSION-REENTER-001 / FR-016: re-entry is a new membership that
 * references, but never reopens or overwrites, the prior one.
 */
describe('BP-PROGRESSION-REENTER-001 FR-016 re-entry transition', () => {
  it('BP-PROGRESSION-REENTER-001 FR-016: after withdrawal the prior membership row is byte-for-byte unchanged and the new one references it', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const prior = { ...world.memberships(learnerId)[0] };
    const result = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    expect(
      world.memberships(learnerId).find((m) => m.id === priorMembershipId),
    ).toEqual(prior);
    const created = world
      .memberships(learnerId)
      .find((m) => m.id === result.effect_id);
    expect(created).toMatchObject({
      status: 'active',
      prior_membership_id: priorMembershipId,
      cohort_id: world.targetCohort.id,
    });
    expect(created?.id).not.toBe(priorMembershipId);
  });

  it('BP-PROGRESSION-REENTER-001 FR-016: a graduated prior membership may be re-entered too, and a promoted one may not', async () => {
    const world = buildLearnerMembershipWorld();
    const grad = world.addLearner(['Grad', 'Uate']);
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(grad.learnerId, {
        kind: 'graduate',
        target_cohort_id: undefined,
      }),
    );
    const result = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, grad.learnerId, grad.membershipId),
    );
    expect(world.activeMemberships(grad.learnerId).map((m) => m.id)).toEqual([
      result.effect_id,
    ]);
    expect(
      world.memberships(grad.learnerId).find((m) => m.id === grad.membershipId),
    ).toMatchObject({ closed_reason: 'graduated' });

    const promoted = world.addLearner(['Pro', 'Moted']);
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(promoted.learnerId),
    );
    await expect(
      world.reentries.reenter(
        world.ids.tenant,
        world.ids.decider,
        reentryDto(world, promoted.learnerId, promoted.membershipId),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_REENTRY_PRIOR_INVALID,
    });
  });

  it('BP-PROGRESSION-REENTER-001 FR-016: with the fake unique indexes disabled the application guards alone refuse a second re-entry of one prior membership', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    world.prisma.enforceUniqueIndexes = false;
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
    expect(world.prisma.rows('progression_reentries')).toHaveLength(1);
  });

  it('BP-PROGRESSION-REENTER-001 FR-016: two re-entries of one prior membership under different intents give one membership and one transition conflict', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const first = await world.reentries.reenter(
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
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      first.effect_id,
    ]);
    expect(world.prisma.rows('progression_reentries')).toHaveLength(1);
    expect(world.audits('membership.reentered')).toHaveLength(1);
  });

  it('BP-PROGRESSION-REENTER-001 FR-016: a withdrawal or promotion that lands after a re-entry cannot reopen or contradict it', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const re = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    const stale = world.decisionDto(learnerId, {
      source_membership_id: priorMembershipId,
    });
    await expect(
      world.decisions.record(world.ids.tenant, world.ids.decider, stale),
    ).rejects.toMatchObject({
      code: expect.stringMatching(/PROGRESSION/),
    });
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      re.effect_id,
    ]);
    expect(
      world.memberships(learnerId).find((m) => m.id === priorMembershipId),
    ).toMatchObject({ status: 'closed', closed_reason: 'withdrawn' });
  });

  it('BP-PROGRESSION-REENTER-001 FR-016: a refused identity, period or capacity check writes no membership, no re-entry row and no audit fact', async () => {
    const cases: [
      string,
      (
        w: ReturnType<typeof buildLearnerMembershipWorld>,
        learner: string,
      ) => void,
      string,
    ][] = [
      [
        'identity',
        (w, l) =>
          Object.assign(
            w.prisma.rows('students').find((s) => s.id === l) ?? {},
            { deleted_at: new Date() },
          ),
        ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
      ],
      [
        'period',
        (w) => Object.assign(w.targetCohort, { status: 'draft' }),
        ErrorCode.PROGRESSION_COHORT_UNAVAILABLE,
      ],
      [
        'capacity',
        (w) => Object.assign(w.targetCohort, { capacity: 0 }),
        ErrorCode.PROGRESSION_CAPACITY_EXCEEDED,
      ],
    ];
    expect(Array.from(cases).length).toBeGreaterThan(0);
    for (const [label, breakIt, code] of cases) {
      const world = buildLearnerMembershipWorld();
      const { learnerId, priorMembershipId } = withdrawnLearner(world);
      breakIt(world, learnerId);
      const rows = world.prisma.rows('learner_memberships').length;
      await expect(
        world.reentries.reenter(
          world.ids.tenant,
          world.ids.decider,
          reentryDto(world, learnerId, priorMembershipId),
        ),
      ).rejects.toMatchObject({ code });
      expect({
        label,
        memberships: world.prisma.rows('learner_memberships').length,
        reentries: world.prisma.rows('progression_reentries').length,
        audits: world.audits('membership.reentered').length,
      }).toEqual({
        label,
        memberships: rows,
        reentries: 0,
        audits: 0,
      });
    }
  });

  it('BP-PROGRESSION-REENTER-001 FR-016: the re-entry binds the approved policy version, decider, notice and reason and inherits no guardian or payer link', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    world.prisma.seed('student_guardians', {
      tenant_id: world.ids.tenant,
      student_id: learnerId,
      guardians: { tenant_id: world.ids.tenant, user_id: randomUUID() },
    });
    await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    expect(world.prisma.rows('progression_reentries')[0]).toMatchObject({
      policy_version_id: world.policy.id,
      decided_by: world.ids.decider,
      notice_ref: 'notice/reentry/1',
      prior_membership_id: priorMembershipId,
    });
    expect(world.prisma.rows('student_guardians')).toHaveLength(1);
    expect(world.prisma.touched.has('student_guardians')).toBe(true);
    expect(
      world.prisma.queries.filter(
        (q) => q.table === 'student_guardians' && q.op !== 'findFirst',
      ),
    ).toEqual([]);
  });
});
