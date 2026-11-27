import { randomUUID } from 'crypto';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-004 (BP-AUDIT-WRITE-001): the audit fact is written in the same
 * transaction as the effect, names the spec's event, and carries opaque ids
 * only (never the reason, names or evidence payload).
 */
describe('FR-004 atomic, opaque audit facts', () => {
  it('records progression.decision.recorded with opaque facts only', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner(['Abena', 'Owusu']);
    const dto = world.decisionDto(learnerId);
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const [audit] = world.audits('progression.decision.recorded');
    expect(audit).toMatchObject({
      tenant_id: world.ids.tenant,
      school_id: world.ids.school,
      user_id: world.ids.decider,
      resource_id: decision.id,
    });
    const serialized = JSON.stringify(audit.changes);
    expect(serialized).not.toContain(dto.reason);
    expect(serialized).not.toContain('Abena');
    expect(serialized).not.toContain('final_results');
  });

  it('rolls the decision and its membership effect back when the audit insert fails', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId, membershipId } = world.addLearner();
    world.prisma.beforeCreate = (table) => {
      if (table === 'audit_logs') throw new Error('audit store down');
    };
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId),
      ),
    ).rejects.toThrow('audit store down');
    expect(world.prisma.rows('progression_decisions')).toHaveLength(0);
    expect(world.activeMemberships(learnerId).map((m) => m.id)).toEqual([
      membershipId,
    ]);
  });

  it('records a transfer stage event for every saga stage', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const saga = await world.sagas.open(world.ids.tenant, world.ids.decider, {
      direction: 'out',
      learner_id: learnerId,
      counterpart_ref: 'school/destination',
      intent_id: '7d1f0e8e-3d7e-4a3c-9a55-0c1e7c1c1a01',
    });
    await world.sagas.decide(
      world.ids.tenant,
      world.ids.decider,
      saga.id,
      'source_decision',
      {
        decision: 'refuse',
        evidence_ref: 'decision/1',
        intent_id: '7d1f0e8e-3d7e-4a3c-9a55-0c1e7c1c1a02',
      },
    );
    // Every stage writes its event: the request advances; a refusal moves the
    // saga to a failed state and is recorded as transfer.stage.failed
    // (feature 22 audit events: transfer.stage.advanced|failed|compensated).
    expect(world.audits('transfer.stage.advanced')).toHaveLength(1);
    const failed = world.audits('transfer.stage.failed');
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ resource_id: saga.id });
  });

  it('records progression.decision.corrected atomically with opaque ids only', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const reason = 'Correction of a clerical error in the notice';
    const correction = await world.corrections.correct(
      world.ids.tenant,
      world.ids.decider,
      decision.id,
      {
        kind: 'correction',
        outcome: 'amended',
        reason,
        intent_id: randomUUID(),
      },
    );
    const [audit] = world.audits('progression.decision.corrected');
    expect(audit).toMatchObject({
      resource_id: correction.id,
      school_id: world.ids.school,
    });
    expect(JSON.stringify(audit.changes)).not.toContain(reason);

    world.prisma.beforeCreate = (table) => {
      if (table === 'audit_logs') throw new Error('audit store down');
    };
    await expect(
      world.corrections.correct(
        world.ids.tenant,
        world.ids.decider,
        decision.id,
        {
          kind: 'correction',
          outcome: 'upheld',
          reason,
          intent_id: randomUUID(),
        },
      ),
    ).rejects.toThrow('audit store down');
    expect(world.prisma.rows('progression_decision_corrections')).toHaveLength(
      1,
    );
  });
});
