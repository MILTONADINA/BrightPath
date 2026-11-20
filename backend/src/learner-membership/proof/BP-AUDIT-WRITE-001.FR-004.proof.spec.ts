import { randomUUID } from 'crypto';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';
import {
  reentryDto,
  withdrawnLearner,
} from '../testing/learner-membership-reentry-fixture';

const NAMES = ['Abena', 'Owusu'];
const failAuditInserts = (
  world: ReturnType<typeof buildLearnerMembershipWorld>,
) => {
  world.prisma.beforeCreate = (table) => {
    if (table === 'audit_logs') throw new Error('audit store down');
  };
};

describe('feature 22 protected mutations write their audit fact', () => {
  it('BP-AUDIT-WRITE-001 FR-004: each protected mutation commits its audit fact with the effect or rolls both back, and the fact holds opaque identifiers only', async () => {
    // Decision: effect and audit fact exist together, the fact has no personal data or reason.
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner(NAMES);
    const dto = world.decisionDto(learnerId);
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    const [recorded] = world.audits('progression.decision.recorded');
    expect(recorded).toMatchObject({
      tenant_id: world.ids.tenant,
      school_id: world.ids.school,
      user_id: world.ids.decider,
      resource_id: decision.id,
    });
    const serialized = JSON.stringify(recorded);
    for (const forbidden of [
      dto.reason,
      'Abena',
      'Owusu',
      'final_results',
      'notice/2027/1',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
    expect(world.audits('progression.decision.recorded')).toHaveLength(
      world.prisma.rows('progression_decisions').length,
    );

    // Decision with a failing audit store: no decision and no membership change survive.
    const failing = buildLearnerMembershipWorld();
    const f = failing.addLearner();
    failAuditInserts(failing);
    await expect(
      failing.decisions.record(
        failing.ids.tenant,
        failing.ids.decider,
        failing.decisionDto(f.learnerId),
      ),
    ).rejects.toThrow('audit store down');
    expect(failing.prisma.rows('progression_decisions')).toHaveLength(0);
    expect(failing.activeMemberships(f.learnerId).map((m) => m.id)).toEqual([
      f.membershipId,
    ]);
    expect(failing.memberships(f.learnerId)).toHaveLength(1);

    // Re-entry with a failing audit store: no new membership.
    const re = buildLearnerMembershipWorld();
    const w = withdrawnLearner(re);
    failAuditInserts(re);
    await expect(
      re.reentries.reenter(
        re.ids.tenant,
        re.ids.decider,
        reentryDto(re, w.learnerId, w.priorMembershipId),
      ),
    ).rejects.toThrow('audit store down');
    expect(re.memberships(w.learnerId)).toHaveLength(1);

    // Correction with a failing audit store: no correction row; success writes an opaque fact.
    const corr = buildLearnerMembershipWorld();
    const c = corr.addLearner();
    const cd = await corr.decisions.record(
      corr.ids.tenant,
      corr.ids.decider,
      corr.decisionDto(c.learnerId),
    );
    const reason = 'Clerical correction of the notice wording';
    const body = {
      kind: 'correction' as const,
      outcome: 'amended' as const,
      reason,
      intent_id: randomUUID(),
    };
    failAuditInserts(corr);
    await expect(
      corr.corrections.correct(corr.ids.tenant, corr.ids.decider, cd.id, body),
    ).rejects.toThrow('audit store down');
    expect(corr.prisma.rows('progression_decision_corrections')).toHaveLength(
      0,
    );
    corr.prisma.beforeCreate = undefined;
    const correction = await corr.corrections.correct(
      corr.ids.tenant,
      corr.ids.decider,
      cd.id,
      body,
    );
    const [corrected] = corr.audits('progression.decision.corrected');
    expect(corrected).toMatchObject({
      resource_id: correction.id,
      school_id: corr.ids.school,
    });
    expect(JSON.stringify(corrected)).not.toContain(reason);

    // Transfer saga open: the stage fact is opaque and a failing audit store leaves no saga.
    const tr = buildLearnerMembershipWorld();
    const t = tr.addLearner(NAMES);
    failAuditInserts(tr);
    const open = {
      direction: 'out' as const,
      learner_id: t.learnerId,
      counterpart_ref: 'school/destination',
      intent_id: randomUUID(),
    };
    await expect(
      tr.sagas.open(tr.ids.tenant, tr.ids.decider, open),
    ).rejects.toThrow('audit store down');
    expect(tr.prisma.rows('transfer_sagas')).toHaveLength(0);
    tr.prisma.beforeCreate = undefined;
    const saga = await tr.sagas.open(tr.ids.tenant, tr.ids.decider, open);
    const [stage] = tr.audits('transfer.stage.advanced');
    expect(stage).toMatchObject({
      resource_id: saga.id,
      tenant_id: tr.ids.tenant,
    });
    expect(JSON.stringify(stage)).not.toMatch(
      /Abena|Owusu|school\/destination/,
    );
  });
});
