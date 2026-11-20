import { ErrorCode } from '../../common/errors/error-codes';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-PROGRESSION-GRADUATE-001 / FR-014: one authorized graduation; pending
 * prerequisites, replay and correction keep the issued decision; no debt gate,
 * transcript, GPA, alumni or subscription side effect.
 */
const graduate = { kind: 'graduate' as const, target_cohort_id: undefined };
const rowCounts = (world: ReturnType<typeof buildLearnerMembershipWorld>) =>
  Object.fromEntries(
    Object.entries(world.prisma.tables).map(([table, rows]) => [
      table,
      rows.length,
    ]),
  );

describe('BP-PROGRESSION-GRADUATE-001 FR-014 graduation transition', () => {
  it('BP-PROGRESSION-GRADUATE-001 FR-014: graduating adds exactly one decision, one audit fact and no other row anywhere (no alumni, subscription, transcript or invoice record)', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    world.prisma.seed('student_guardians', {
      tenant_id: world.ids.tenant,
      student_id: learnerId,
      guardians: { tenant_id: world.ids.tenant, user_id: 'x' },
    });
    const before = rowCounts(world);
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, graduate),
    );
    const after = rowCounts(world);
    const changed = Object.keys(after).filter((t) => after[t] !== before[t]);
    expect(changed.sort()).toEqual(['audit_logs', 'progression_decisions']);
    expect(after.progression_decisions - before.progression_decisions).toBe(1);
    expect(after.audit_logs - before.audit_logs).toBe(1);
    expect(world.prisma.rows('student_guardians')).toHaveLength(1);
  });

  it('BP-PROGRESSION-GRADUATE-001 FR-014: a pending graduation records its evidence gaps, changes no membership and can be completed later only by a new authorized decision', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const pending = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, {
        ...graduate,
        evidence: {
          snapshot_ref: 'snap/p',
          components: [
            { key: 'final_results', state: 'contested', version_ref: 'r/p' },
          ],
        },
      }),
    );
    expect(pending.status).toBe('pending_prerequisites');
    expect(world.prisma.rows('progression_decisions')[0].evidence_gaps).toEqual(
      ['final_results'],
    );
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
    const complete = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, graduate),
    );
    expect(complete.status).toBe('effective');
    expect(complete.id).not.toBe(pending.id);
    expect(
      world.prisma
        .rows('progression_decisions')
        .find((d) => d.id === pending.id)?.status,
    ).toBe('pending_prerequisites');
  });

  it('BP-PROGRESSION-GRADUATE-001 FR-014: duplicate execution, same intent or new intent, issues one decision and the second graduation is refused', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    const dto = world.decisionDto(learnerId, graduate);
    const first = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    expect(
      (await world.decisions.record(world.ids.tenant, world.ids.decider, dto))
        .id,
    ).toBe(first.id);
    await expect(
      world.decisions.record(world.ids.tenant, world.ids.decider, {
        ...dto,
        intent_id: '3f2b8a9e-6c61-4f0a-8f3e-1d2b3c4d5e6f',
      }),
    ).rejects.toMatchObject({ code: expect.stringMatching(/PROGRESSION/) });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.memberships(learnerId)).toEqual([
      expect.objectContaining({ id: membershipId, closed_reason: 'graduated' }),
    ]);
  });

  it('BP-PROGRESSION-GRADUATE-001 FR-014: a correction after graduation is a separate row and leaves the issued decision and the closed membership as they were', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, graduate),
    );
    const decisionBefore = { ...world.prisma.rows('progression_decisions')[0] };
    const membershipBefore = world
      .memberships(learnerId)
      .map((m) => ({ ...m }));
    await world.corrections.correct(
      world.ids.tenant,
      world.ids.decider,
      decision.id,
      {
        kind: 'correction',
        outcome: 'amended',
        reason: 'Notice reference typed wrongly',
        intent_id: 'c7f0a1b2-3d4e-4f50-8a6b-7c8d9e0f1a2b',
      },
    );
    expect(world.prisma.rows('progression_decisions')[0]).toEqual(
      decisionBefore,
    );
    expect(world.memberships(learnerId)).toEqual(membershipBefore);
    expect(world.audits('progression.decision.corrected')).toHaveLength(1);
  });

  it.each(['tertiary_credit', 'competency', 'award'])(
    'BP-PROGRESSION-GRADUATE-001 FR-014: a %s programme answers unavailable instead of inventing a credit or GPA rule',
    async (programme) => {
      const world = buildLearnerMembershipWorld();
      const { learnerId, membershipId } = world.addLearner();
      world.policy.programme_type = programme;
      await expect(
        world.decisions.record(
          world.ids.tenant,
          world.ids.decider,
          world.decisionDto(learnerId, graduate),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.PROGRESSION_PROGRAMME_UNAVAILABLE,
      });
      expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
        membershipId,
      ]);
    },
  );
});
