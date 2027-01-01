import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryAwardClassificationService } from './tertiary-award-classification.service';
import { TertiaryAwardService } from './tertiary-award.service';
import { TertiaryClearanceService } from './tertiary-clearance.service';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryDeferralReadService } from './tertiary-deferral-read.service';
import { TertiaryDeferralService } from './tertiary-deferral.service';
import { TertiaryProgressionService } from './tertiary-progression.service';
import { seedLearner } from './programme-enrolment.spec-helper';
import {
  ACTOR,
  POLICY_BODIES,
  SCHOOL,
  makeWorld,
} from './tertiary.spec-helper';

/**
 * Feature 84 row proofs FR-008 .. FR-011. The real progression, deferral,
 * clearance and award services run against the in-memory tertiary database;
 * only the DB boundary is faked and the clock is pinned.
 */
const NOW = new Date('2026-06-15T10:00:00Z');
const code = (c: ErrorCode) => ({ response: { code: c } });

beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
afterEach(() => jest.restoreAllMocks());

function progressionSetup(
  policies: Parameters<ReturnType<typeof makeWorld>['seedPolicies']>[0],
) {
  const w = makeWorld();
  w.seedPolicies(policies);
  const rule = w.db
    .rows('tertiary_policy_versions')
    .find((p) => p.policy_kind === 'standing');
  const service = new TertiaryProgressionService(w.prisma, w.audit as never);
  const learner = seedLearner(w, 1);
  w.db.rows('students')[0].profile_id = 'linked-student';
  const decide = (
    over: Record<string, unknown> = {},
    kinds: readonly string[] = ['STANDING', 'PROBATION'],
  ) =>
    service.decide(
      w.actor,
      {
        organization_id: SCHOOL,
        learner_ref: learner,
        kind: 'PROBATION',
        outcome_code: 'SUPPORT_INTERVAL',
        rule_version_id: (rule?.id as string) ?? 'no-rule',
        reason: 'Committee reviewed the calculated evidence',
        evidence: {
          calculation_version: 'calc-v7',
          calculated_value: '1.37',
          source_ref: 'calc-run-1',
        },
        intent_id: 'intent-progress-1',
        ...over,
      } as never,
      kinds,
    );
  return { w, decide };
}

function deferralSetup(
  policies: Parameters<ReturnType<typeof makeWorld>['seedPolicies']>[0],
) {
  const w = makeWorld();
  w.seedPolicies(policies);
  const offering = w.seedOffering();
  const policy = w.db
    .rows('tertiary_policy_versions')
    .find((p) => p.policy_kind === 'deferral');
  const args = [w.prisma, w.audit as never] as const;
  const deferrals = new TertiaryDeferralService(...args);
  const reads = new TertiaryDeferralReadService(...args);
  const defer = (over: Record<string, unknown> = {}) =>
    deferrals.decide(w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      offering_id: offering.id,
      policy_version_id: (policy?.id as string) ?? 'none',
      outcome: 'APPROVED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
      requested_at: new Date('2026-06-10T08:00:00Z'),
      reason_text: 'Serious family illness (protected)',
      intent_id: 'intent-defer-1',
      ...over,
    } as never);
  return { w, reads, defer };
}

const result = (
  course_ref: string,
  attempt_no: number,
  score: string,
  over: Record<string, unknown> = {},
) => ({
  course_ref,
  attempt_no,
  score,
  weight: '1',
  scale_version: 'scale-v3',
  rounding_version: 'round-v2',
  ...over,
});

function awardSetup() {
  const w = makeWorld();
  w.seedPolicy('grading');
  const policy = w.seedPolicy('award');
  const args = [w.prisma, w.audit as never] as const;
  const classification = new TertiaryAwardClassificationService(...args);
  const awards = new TertiaryAwardService(...args);
  const clearance = new TertiaryClearanceService(...args);
  const classify = (results: unknown[], over: Record<string, unknown> = {}) =>
    classification.classify(w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      award_ref: 'BSC-1',
      policy_version_id: policy.id,
      results,
      intent_id: 'intent-classify-1',
      ...over,
    } as never);
  const record = (classificationId: string) =>
    awards.record(w.actor, {
      organization_id: SCHOOL,
      classification_id: classificationId,
      audience: 'class-2026',
      intent_id: 'intent-award-1',
    } as never);
  return { w, policy, clearance, classify, record };
}

describe('Feature 84 progression rows', () => {
  it('BP-BLUEPRINT-0550-001 FR-008: a GPA with no standing rule creates nothing; with rule and evidence one reasoned decision carries support, notice and appeal; correction supersedes; discontinuation needs its own authority', async () => {
    const none = progressionSetup(['grading', 'examination']);
    await expect(
      none.decide({
        evidence: {
          calculation_version: 'x',
          calculated_value: '0.5',
          source_ref: 'r',
        },
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'standing' },
      },
    });
    expect(none.w.db.rows('tertiary_progression_decisions')).toHaveLength(0);

    const s = progressionSetup(['grading', 'examination', 'standing']);
    await expect(
      s.decide({ evidence: { calculation_version: 'calc-v7' } }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_RULE_REFUSED,
        details: { reason: 'evidence_incomplete' },
      },
    });
    expect(s.w.db.rows('tertiary_progression_decisions')).toHaveLength(0);
    const first = await s.decide();
    expect(first).toMatchObject({
      kind: 'PROBATION',
      version_no: 1,
      support_start: '2026-06-15',
      support_end: '2026-07-02',
    });
    expect(first.appeal_until).toBe('2026-06-24T10:00:00.000Z');
    expect(first.notice_ref).toBe('notice-intent-progress-1');
    await expect(
      s.decide({ intent_id: 'intent-progress-2' }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
    const second = await s.decide({
      intent_id: 'intent-progress-2',
      supersedes_id: first.id,
    });
    expect(second).toMatchObject({ version_no: 2, supersedes_id: first.id });
    expect(s.w.db.rows('tertiary_progression_decisions')).toHaveLength(2);
    const discontinue = {
      kind: 'DISCONTINUATION',
      outcome_code: 'DISCONTINUED',
      intent_id: 'intent-discontinue-1',
    };
    await expect(s.decide(discontinue)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_NOT_AUTHORISED),
    );
    expect(await s.decide(discontinue, ['DISCONTINUATION'])).toMatchObject({
      kind: 'DISCONTINUATION',
    });
  });

  it('BP-BLUEPRINT-0551-001 FR-009: ordinary status shows only minimal deferral state, the reason is separate and audited on read, and the interval is explicit and bounded by policy', async () => {
    const s = deferralSetup(['deferral', 'programme']);
    await expect(s.defer({ effective_to: '2028-12-01' })).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_INTERVAL_INVALID),
    );
    expect(s.w.db.rows('tertiary_deferral_decisions')).toHaveLength(0);
    const d = await s.defer();
    expect(s.w.db.rows('tertiary_deferral_decisions')[0].consequences).toEqual(
      POLICY_BODIES.deferral.consequences,
    );
    const status = await s.reads.status(s.w.actor, 'learner-1', {
      organization_id: SCHOOL,
    });
    expect(status).toEqual({
      state: 'DEFERRED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
    });
    expect(JSON.stringify(status)).not.toContain('illness');
    expect(
      JSON.stringify(s.w.db.rows('tertiary_deferral_decisions')),
    ).not.toContain('illness');
    const before = s.w.db.auditCalls.length;
    const reason = await s.reads.reason(s.w.actor, d.id, {
      organization_id: SCHOOL,
    });
    expect(reason.reason_text).toContain('illness');
    expect(s.w.db.auditCalls[before].params).toMatchObject({
      action: 'READ',
      resourceType: 'tertiary_deferral_reason',
    });
    expect((await s.defer()).id).toBe(d.id); // replay, history immutable
    expect(s.w.db.rows('tertiary_deferral_decisions')).toHaveLength(1);
    const noPolicy = deferralSetup(['programme']);
    await expect(noPolicy.defer()).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'deferral' },
      },
    });
  });

  it('BP-BLUEPRINT-0553-001 FR-010: an earned award with unpaid obligations keeps its result; a restriction needs the exact policy, minimum impact, notice and appeal', async () => {
    const s = awardSetup();
    const earned = await s.record(
      (await s.classify([result('C1', 1, '70')])).id,
    );
    const awardRow = JSON.stringify(s.w.db.rows('tertiary_awards'));
    const classRow = JSON.stringify(
      s.w.db.rows('tertiary_award_classifications'),
    );
    const open = await s.clearance.record(s.w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      kind: 'debt',
      status: 'OPEN',
      intent_id: 'intent-clear-a',
    } as never);
    expect(open).toMatchObject({ kind: 'debt', status: 'OPEN', version_no: 1 });
    expect(JSON.stringify(s.w.db.rows('tertiary_awards'))).toBe(awardRow);
    expect(JSON.stringify(s.w.db.rows('tertiary_award_classifications'))).toBe(
      classRow,
    );
    expect(earned.version_no).toBe(1);
    const restrict = (over: Record<string, unknown> = {}) =>
      s.clearance.restrict(s.w.actor, {
        organization_id: SCHOOL,
        learner_ref: 'learner-1',
        kind: 'debt',
        policy_version_id: 'none',
        restriction_scope: 'ceremony-only',
        supersedes_id: open.id,
        intent_id: 'intent-restrict-1',
        ...over,
      } as never);
    await expect(restrict()).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'clearance' },
      },
    });
    const clearancePolicy = s.w.seedPolicy('clearance');
    await expect(
      restrict({
        policy_version_id: clearancePolicy.id,
        restriction_scope: 'withhold-transcript',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_RESTRICTION_REFUSED));
    const ok = await restrict({ policy_version_id: clearancePolicy.id });
    expect(ok).toMatchObject({
      status: 'RESTRICTED',
      restriction_scope: 'ceremony-only',
      notice_ref: 'notice-intent-restrict-1',
    });
    expect(ok.appeal_until).toBe('2026-06-21T10:00:00.000Z');
    expect(JSON.stringify(s.w.db.rows('tertiary_awards'))).toBe(awardRow);
  });

  it('BP-BLUEPRINT-0554-001 FR-011: classification uses the policy boundary and rounding, applies repeat treatment with provenance and rejects mixed or example versions', async () => {
    const s = awardSetup();
    const klass = async (score: string, n: number) =>
      (
        await s.classify([result('C1', 1, score)], {
          intent_id: `intent-c-${n}`,
          learner_ref: `l-${n}`,
        })
      ).class_code;
    expect(await klass('58.4', 1)).toBe('PASS');
    expect(await klass('58.5', 2)).toBe('MERIT');
    expect(await klass('58.6', 3)).toBe('MERIT');
    expect(await klass('58.45', 4)).toBe('MERIT'); // half_up rounding version applies first
    const repeated = await s.classify(
      [result('C2', 1, '40'), result('C2', 2, '60')],
      { intent_id: 'intent-repeat', learner_ref: 'l-5' },
    );
    expect(repeated).toMatchObject({
      repeat_treatment: 'latest',
      final_score: '60.0',
      class_code: 'MERIT',
      scale_version: 'scale-v3',
      rounding_version: 'round-v2',
    });
    expect(JSON.stringify(repeated.provenance)).toContain('"attempt_no":1');
    const before = s.w.db.rows('tertiary_award_classifications').length;
    await expect(
      s.classify([result('C1', 1, '70', { scale_version: 'example-bands' })], {
        intent_id: 'intent-ex',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_VERSION_MIXED));
    await expect(
      s.classify(
        [
          result('C1', 1, '70'),
          result('C2', 1, '70', { rounding_version: 'round-v1' }),
        ],
        { intent_id: 'intent-mixed' },
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_VERSION_MIXED));
    expect(s.w.db.rows('tertiary_award_classifications')).toHaveLength(before);
    expect(ACTOR).toBeDefined();
  });
});
