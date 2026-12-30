import { randomUUID } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';
import {
  approvedBatchDecisions,
  crashOnMembershipInsert,
} from '../testing/learner-membership-batch-fixture';
import {
  reentryDto,
  withdrawnLearner,
} from '../testing/learner-membership-reentry-fixture';
import {
  acceptedTransferOut,
  exportBody,
  sourceApprovedTransferIn,
} from '../testing/learner-membership-transfer-fixture';

/** Snapshot of every row count, so "nothing else changed" is a falsifiable claim. */
const counts = (world: ReturnType<typeof buildLearnerMembershipWorld>) =>
  Object.fromEntries(
    Object.entries(world.prisma.tables).map(([table, rows]) => [
      table,
      rows.length,
    ]),
  );

describe('feature 22 story rows through the real services', () => {
  it('BP-PROGRESSION-PROMOTE-001 US-22.1: changed evidence promotes nobody; the same intent twice gives one effective membership and retains the prior period', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    // Scores, attendance and balance live in other tables: change them and read the history.
    world.prisma.seed('students', {
      tenant_id: world.ids.tenant,
      organization_id: world.ids.school,
      first_name: 'Other',
      last_name: 'Learner',
      deleted_at: null,
    });
    const quiet = counts(world);
    await world.reads.history(
      world.ids.tenant,
      world.ids.decider,
      learnerId,
      {},
    );
    expect(counts(world)).toEqual(quiet);
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
    // Only a human actor holding the promote capability can decide.
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.reviewer,
        world.decisionDto(learnerId),
      ),
    ).rejects.toBeDefined();
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);

    const dto = world.decisionDto(learnerId);
    const first = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const replay = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    expect(replay.id).toBe(first.id);
    expect(replay.effect_id).toBe(first.effect_id);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.audits('progression.decision.recorded')).toHaveLength(1);
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      first.effect_id,
    ]);
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toMatchObject({
      status: 'closed',
      closed_reason: 'promoted',
      period_id: world.ids.periodNow,
    });
  });

  it('BP-PROGRESSION-REPEAT-001 US-22.2: repeat and promotion for one learner leave one effective outcome, refuse the other and retain the prior period', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    // The fake store has no transaction isolation, so the race is decided sequentially:
    // the second decision for the same source membership is the refused one.
    const effective = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, { kind: 'repeat' }),
    );
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId, {
          kind: 'promote',
          source_membership_id: membershipId,
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    expect(effective).toMatchObject({ kind: 'repeat', status: 'effective' });
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    expect(world.activeMemberships(learnerId)[0]).toMatchObject({
      prior_membership_id: membershipId,
    });
    expect(
      world.memberships(learnerId).find((m) => m.id === membershipId),
    ).toMatchObject({
      status: 'closed',
      period_id: world.ids.periodNow,
    });
  });

  it('BP-PROGRESSION-GRADUATE-001 US-22.3: graduation is not blocked by unrelated debt and creates no alumni or subscription row; a missing result stays pending', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const before = counts(world);
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId, {
        kind: 'graduate',
        target_cohort_id: undefined,
      }),
    );
    expect(decision.status).toBe('effective');
    const after = counts(world);
    expect(
      Object.keys(after)
        .filter((t) => after[t] !== before[t])
        .sort(),
    ).toEqual(['audit_logs', 'progression_decisions']);
    expect(
      [...world.prisma.touched].filter((m) =>
        /invoice|fee|balance|library|alumni|subscription|transcript|gpa/.test(
          m,
        ),
      ),
    ).toEqual([]);
    expect(world.activeMemberships(learnerId)).toHaveLength(0);

    const other = buildLearnerMembershipWorld();
    const pendingLearner = other.addLearner();
    const pending = await other.decisions.record(
      other.ids.tenant,
      other.ids.decider,
      other.decisionDto(pendingLearner.learnerId, {
        kind: 'graduate',
        target_cohort_id: undefined,
        evidence: { snapshot_ref: 'snap/9', components: [] },
      }),
    );
    expect(pending.status).toBe('pending_prerequisites');
    expect(
      other.activeMemberships(pendingLearner.learnerId).map((m) => m.id),
    ).toEqual([pendingLearner.membershipId]);
  });

  it('BP-PROGRESSION-REENTER-001 US-22.4: re-entry creates a new membership referencing the withdrawn one, which stays unchanged, and a concurrent promotion cannot contradict it', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, priorMembershipId } = withdrawnLearner(world);
    const before = {
      ...world.prisma
        .rows('learner_memberships')
        .find((m) => m.id === priorMembershipId),
    };
    const reentry = await world.reentries.reenter(
      world.ids.tenant,
      world.ids.decider,
      reentryDto(world, learnerId, priorMembershipId),
    );
    expect(reentry.effect_id).not.toBe(priorMembershipId);
    expect(
      world.prisma
        .rows('learner_memberships')
        .find((m) => m.id === priorMembershipId),
    ).toEqual(before);
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
    expect(world.activeMemberships(learnerId)[0]).toMatchObject({
      id: reentry.effect_id,
      prior_membership_id: priorMembershipId,
    });
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId, {
          source_membership_id: priorMembershipId,
          intent_id: randomUUID(),
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    });
    expect(world.activeMemberships(learnerId)).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0211-001 US-22.5: a 50-learner batch interrupted after 20 resumes the other 30 with stable identities and no invoices', async () => {
    const world = buildLearnerMembershipWorld({ capacity: 100 });
    const items = await approvedBatchDecisions(world, 50);
    const restore = crashOnMembershipInsert(world, 21);
    await expect(
      world.batches.create(world.ids.tenant, world.ids.decider, {
        items: items.map(({ decision_id, item_intent_id }) => ({
          decision_id,
          item_intent_id,
        })),
        intent_id: randomUUID(),
      }),
    ).rejects.toThrow('process interrupted');
    restore();
    const batchId = world.prisma.rows('progression_batches')[0].id as string;
    const applied = world.prisma
      .rows('progression_batch_items')
      .filter((i) => i.outcome === 'succeeded')
      .map((i) => `${i.item_intent_id}:${i.effect_id}`);
    expect(applied).toHaveLength(20);
    const auditsBefore = world.audits('progression.decision.recorded').length;
    const resumed = await world.batches.resume(
      world.ids.tenant,
      world.ids.decider,
      batchId,
    );
    expect(resumed.counts).toEqual({
      succeeded: 50,
      failed: 0,
      skipped: 0,
      not_applied: 0,
    });
    expect(
      resumed.items
        .filter((i) => i.outcome === 'succeeded')
        .map((i) => `${i.item_intent_id}:${i.effect_id}`)
        .slice(0, 20),
    ).toEqual(applied);
    expect(
      world.prisma
        .rows('learner_memberships')
        .filter((m) => m.status === 'active'),
    ).toHaveLength(50);
    expect(
      world.prisma
        .rows('learner_memberships')
        .filter((m) => m.status === 'closed'),
    ).toHaveLength(50);
    expect(world.audits('progression.decision.recorded')).toHaveLength(
      auditsBefore,
    );
    expect(resumed.invoices_created).toBe(0);
    expect(
      [...world.prisma.touched].filter((m) => /invoice|fee/.test(m)),
    ).toEqual([]);
  });

  it('BP-TRANSFER-EXTERNAL-IN-001 US-22.6: a duplicate identity is not overwritten and opens reconciliation; a failed import shows failed stages, never completion', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner(['Kwame', 'Darko']);
    const studentBefore = {
      ...world.prisma.rows('students').find((s) => s.id === learnerId),
    };
    const membershipsBefore = world.prisma
      .rows('learner_memberships')
      .map((m) => ({ ...m }));
    const sagaId = await sourceApprovedTransferIn(world);
    const admitted = await world.transferIn.admit(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      {
        source_ref: 'external/source',
        packet: {
          full_name: 'Kwame Darko',
          date_of_birth: '2014-05-02',
          external_learner_ref: 'x/1',
        },
        intent_id: randomUUID(),
      },
    );
    expect(admitted.reconciliation_state).toBe('conflict');
    expect(
      world.prisma.rows('students').find((s) => s.id === learnerId),
    ).toEqual(studentBefore);
    expect(world.prisma.rows('learner_memberships')).toEqual(membershipsBefore);
    expect(world.prisma.rows('students')).toHaveLength(1);

    const failing = buildLearnerMembershipWorld();
    const failingSaga = await sourceApprovedTransferIn(failing);
    await failing.transferIn.admit(
      failing.ids.tenant,
      failing.ids.decider,
      failingSaga,
      {
        source_ref: 'external/source',
        packet: {
          full_name: 'Esi Quaye',
          date_of_birth: '2013-02-02',
          external_learner_ref: 'x/2',
        },
        intent_id: randomUUID(),
      },
    );
    const step = (name: 'effective' | 'destination_failed') => ({
      evidence_ref: `e/${name}`,
      intent_id: randomUUID(),
      step: name,
    });
    await failing.sagas.decide(
      failing.ids.tenant,
      failing.ids.decider,
      failingSaga,
      'destination_decision',
      {
        decision: 'approve',
        evidence_ref: 'e/approve',
        intent_id: randomUUID(),
      },
    );
    await failing.sagas.handover(
      failing.ids.tenant,
      failing.ids.decider,
      failingSaga,
      step('effective'),
    );
    const failed = await failing.sagas.handover(
      failing.ids.tenant,
      failing.ids.decider,
      failingSaga,
      step('destination_failed'),
    );
    expect(failed).toMatchObject({
      state: 'destination_failed',
      completed: false,
    });
    expect(failing.prisma.rows('learner_memberships')).toHaveLength(0);
    expect(failing.audits('transfer.stage.failed').length).toBeGreaterThan(0);
  });

  it('BP-TRANSFER-EXTERNAL-OUT-001 US-22.7: a handover exports only the approved packet to a confirmed recipient and debt or conduct records do not block it', async () => {
    const world = buildLearnerMembershipWorld({
      approvedFields: ['full_name', 'date_of_birth'],
    });
    const { learnerId } = world.addLearner(['Akosua', 'Frimpong']);
    const sensitive = {
      outstanding_balance: 913377.55,
      conduct_notes: 'secret conduct note [handover-conduct-canary]',
      medical_notes: 'secret clinical note [handover-clinical-canary]',
    };
    Object.assign(
      world.prisma.rows('students').find((s) => s.id === learnerId) ?? {},
      sensitive,
    );
    const sagaId = await acceptedTransferOut(world, learnerId);
    // Requesting an unapproved field is refused and nothing is issued.
    // 'last_level_code' has a resolver but is not in the approved packet;
    // 'medical_notes' has neither.
    for (const unapproved of ['last_level_code', 'medical_notes']) {
      await expect(
        world.handovers.issue(
          world.ids.tenant,
          world.ids.decider,
          sagaId,
          exportBody(['full_name', unapproved]),
        ),
      ).rejects.toBeDefined();
    }
    expect(world.prisma.rows('handover_packets')).toHaveLength(0);
    const issued = await world.handovers.issue(
      world.ids.tenant,
      world.ids.decider,
      sagaId,
      exportBody(['full_name', 'date_of_birth']),
    );
    expect(Object.keys(issued.packet.values ?? {}).sort()).toEqual([
      'date_of_birth',
      'full_name',
    ]);
    // Inspect every key and value, including nested metadata and identifiers.
    // A decimal money canary cannot occur inside a random UUID as "900" can.
    const assertNoSensitiveData = (value: unknown): void => {
      if (value !== null && typeof value === 'object') {
        for (const [key, nested] of Object.entries(value)) {
          assertNoSensitiveData(key);
          assertNoSensitiveData(nested);
        }
        return;
      }
      expect(String(value)).not.toContain('secret');
      for (const forbidden of Object.values(sensitive)) {
        expect(String(value)).not.toContain(String(forbidden));
      }
    };
    assertNoSensitiveData(issued);
    expect(world.prisma.rows('handover_packets')[0]).toMatchObject({
      recipient_confirmation_ref: 'confirmation/recipient/1',
      irreversible_download_acknowledged: true,
    });
    expect(issued.irreversible_download_warning).toMatch(/cannot be recalled/);
    expect(issued).toMatchObject({
      state: 'packet_issued',
      completed: false,
      destination_access: 'none',
    });
    expect(
      [...world.prisma.touched].filter((m) =>
        /invoice|fee|payment|conduct|discipline/.test(m),
      ),
    ).toEqual([]);
  });
});
