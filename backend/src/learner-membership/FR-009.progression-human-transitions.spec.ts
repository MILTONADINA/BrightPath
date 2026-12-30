// INV-VERIFY-024-CLASS: Enumerates every learner-membership production file and asserts none reads scores, attendance, balances or model outputs.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { LEARNER_MEMBERSHIP_DECISION_KINDS } from './dto/learner-membership.dto';
import { buildLearnerMembershipWorld } from './testing/learner-membership-world';

/**
 * FR-009 (BP-CAND-0210): each transition is a separate, human-authorized,
 * versioned decision binding policy, evidence, conflict check, reason,
 * effective period, notice and appeal; no score, attendance, balance or model
 * value decides or streams a learner.
 */
const FORBIDDEN_SOURCES =
  /\b(grades|assessment_results|exam_results|attendance_records|attendance_marks|invoices|payments|fee_balances|library_loans|ml_|model_scores)\b/;

describe('FR-009 separate human-authorized versioned transitions', () => {
  it('offers promote, repeat and graduate as distinct kinds and nothing implicit', () => {
    expect([...LEARNER_MEMBERSHIP_DECISION_KINDS]).toEqual([
      'promote',
      'repeat',
      'graduate',
    ]);
  });

  it('binds policy, evidence, conflict check, reason, effective date, notice and appeal', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const decision = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    const stored = world.prisma
      .rows('progression_decisions')
      .find((d) => d.id === decision.id);
    expect(stored).toMatchObject({
      policy_version_id: world.policy.id,
      evidence_snapshot_ref: 'evidence/snapshot/1',
      conflict_check_ref: expect.stringContaining('passed'),
      notice_ref: 'notice/2027/1',
      appeal_ref: 'appeal/route/1',
      decided_by: world.ids.decider,
    });
    expect(stored?.reason).toBeTruthy();
  });

  it('refuses a decider who is a linked guardian of the learner (conflict check)', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    world.prisma.seed('student_guardians', {
      tenant_id: world.ids.tenant,
      student_id: learnerId,
      guardians: { tenant_id: world.ids.tenant, user_id: world.ids.decider },
    });
    await expect(
      world.decisions.record(
        world.ids.tenant,
        world.ids.decider,
        world.decisionDto(learnerId),
      ),
    ).rejects.toMatchObject({ code: 'PROGRESSION.DECIDER.CONFLICT' });
  });

  it('has no code path that reads scores, attendance, balances or model outputs', () => {
    const dir = __dirname;
    const sources = readdirSync(dir).filter(
      (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'),
    );
    expect(Array.from(sources).length).toBeGreaterThan(0);
    for (const file of sources) {
      expect({
        file,
        hit: FORBIDDEN_SOURCES.test(readFileSync(join(dir, file), 'utf8')),
      }).toEqual({ file, hit: false });
    }
  });

  it('touches no score, attendance, balance or finance model while deciding', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      world.decisionDto(learnerId),
    );
    expect(Array.from(world.prisma.touched).length).toBeGreaterThan(0);
    for (const model of world.prisma.touched) {
      expect(model).not.toMatch(FORBIDDEN_SOURCES);
    }
  });
});
