/**
 * Feature 86 user-story row proofs (US-86.5 .. US-86.10). Each case drives the
 * real feature-86 service or helper; only the Prisma boundary and the provider
 * adapter (IO) are faked. Titles carry the requirement id and the row label.
 */
import { Prisma } from '@prisma/client';
import { TertiaryEngagementService } from './tertiary-engagement.service';
import { TertiaryExamEligibilityService } from './tertiary-exam-eligibility.service';
import { TertiaryExceptionsService } from './tertiary-exceptions.service';
import { TertiaryFeaturePhoneService } from './tertiary-feature-phone.service';
import type { FeaturePhoneProviderVerdict } from './tertiary-feature-phone.adapter';
import { TertiaryActivationEvidenceService } from './tertiary-activation-evidence.service';
import {
  CAPTURE_METHOD_EVIDENCE_KINDS,
  TERTIARY_BOUNDARY_CASES,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  actor,
  approvedRule,
  asPrisma,
  EXAM,
  grant,
  INTENT,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const now = new Date('2026-11-10T12:00:00Z');
const later = new Date('2027-11-10T12:00:00Z');
const POLICY = '99999999-9999-4999-8999-999999999999';
const ATT_RULE = {
  ELIGIBILITY: { requires_attendance: true, attended_statuses: ['PRESENT'] },
};

describe('feature 86 US proofs: US-86.5 engagement inference', () => {
  const MODEL = {
    purpose: 'support',
    minimum_cohort: 10,
    purpose_withdrawn: false,
    bias_evidence_valid: true,
  };
  const row = (id: string, size: number) => ({
    id,
    cohort_key: `k-${id}`,
    cohort_size: size,
    source_complete: true,
    indicator: { band: 'review' },
    interpretation: 'talk',
    contestation_state: 'NONE',
  });
  it('BP-BLUEPRINT-0538-001 US-86.5 reading needs the capability, the minimum cohort is inclusive, and a withdrawn purpose suppresses even a valid cohort', async () => {
    const prisma: PrismaMock = prismaMock();
    const service = new TertiaryEngagementService(asPrisma(prisma));
    approvedRule(prisma, { ENGAGEMENT_MODEL: MODEL });
    await expect(
      service.list(actor(), { model_rule_id: RULE }),
    ).rejects.toBeDefined();
    expect(prisma.engagement_indicators.findMany).not.toHaveBeenCalled();

    // No approved model: nothing is published and no row is even read.
    grant(prisma, 'tertiary.analytics.engagement.read');
    approvedRule(prisma, {});
    const none = await service.list(actor(), { model_rule_id: RULE });
    expect(none.data).toEqual([]);
    expect(none.model).toBeNull();
    expect(prisma.engagement_indicators.findMany).not.toHaveBeenCalled();
    approvedRule(prisma, { ENGAGEMENT_MODEL: MODEL });

    grant(prisma, 'tertiary.analytics.engagement.read');
    prisma.engagement_indicators.findMany.mockResolvedValue([
      row('at', 10),
      row('below', 9),
    ]);
    const ok = await service.list(actor(), { model_rule_id: RULE });
    expect(ok.data.map((d) => [d.published, d.suppression])).toEqual([
      [true, null],
      [false, 'below_minimum_cohort'],
    ]);
    expect(ok.data[1].indicator).toBeNull();
    expect(ok.decides_academic_consequence).toBe(false);

    approvedRule(prisma, {
      ENGAGEMENT_MODEL: { ...MODEL, purpose_withdrawn: true },
    });
    const withdrawn = await service.list(actor(), { model_rule_id: RULE });
    expect(
      withdrawn.data.every(
        (d) => !d.published && d.human_review && d.indicator === null,
      ),
    ).toBe(true);
    expect(withdrawn.decides_academic_consequence).toBe(false);

    // Bias-invalid evidence suppresses even a large complete cohort.
    approvedRule(prisma, {
      ENGAGEMENT_MODEL: { ...MODEL, bias_evidence_valid: false },
    });
    prisma.engagement_indicators.findMany.mockResolvedValue([row('big', 50)]);
    const biased = await service.list(actor(), { model_rule_id: RULE });
    expect(biased.data[0]).toMatchObject({
      published: false,
      suppression: 'bias_evidence_invalid',
      human_review: true,
      indicator: null,
    });

    // Incomplete sources suppress a valid model's large cohort.
    approvedRule(prisma, { ENGAGEMENT_MODEL: MODEL });
    prisma.engagement_indicators.findMany.mockResolvedValue([
      { ...row('inc', 50), source_complete: false },
    ]);
    const incomplete = await service.list(actor(), { model_rule_id: RULE });
    expect(incomplete.data[0]).toMatchObject({
      published: false,
      suppression: 'source_incomplete',
      human_review: true,
      indicator: null,
    });
    expect(incomplete.decides_academic_consequence).toBe(false);
  });
});

describe('feature 86 US proofs: US-86.6 exam registration eligibility', () => {
  it('BP-BLUEPRINT-0539-001 US-86.6 each stored decision state is kept, an exception overrides only INELIGIBLE, and a decision under another rule is stale', async () => {
    const prisma = prismaMock();
    const service = new TertiaryExamEligibilityService(asPrisma(prisma));
    learnerExists(prisma);
    grant(prisma, 'tertiary.attendance.eligibility.read');
    approvedRule(prisma, ATT_RULE);
    const q = { learner_id: LEARNER, exam_version: 2, rule_id: RULE };
    const dec = (state: string, rule = RULE) => ({
      id: 'd-1',
      state,
      exam_ref: EXAM,
      exam_version: 2,
      rule_id: rule,
    });
    for (const state of ['ELIGIBLE', 'INELIGIBLE', 'PENDING', 'UNDER_REVIEW']) {
      prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
        dec(state),
      );
      await expect(service.check(actor(), EXAM, q, now)).resolves.toMatchObject(
        { state, source: 'decision', exception_id: null },
      );
    }
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      dec('ELIGIBLE'),
    );
    prisma.academic_exceptions.findFirst.mockResolvedValue({ id: 'ex-1' });
    await expect(service.check(actor(), EXAM, q, now)).resolves.toMatchObject({
      state: 'ELIGIBLE',
      exception_id: null,
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      dec('INELIGIBLE'),
    );
    await expect(service.check(actor(), EXAM, q, now)).resolves.toMatchObject({
      state: 'OVERRIDDEN',
      exception_id: 'ex-1',
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      dec('ELIGIBLE', POLICY),
    );
    await expect(service.check(actor(), EXAM, q, now)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.BASE.STALE',
    });
    // An open appeal keeps the decision APPEALED, not its stored state.
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(
      dec('INELIGIBLE'),
    );
    prisma.attendance_decision_appeals.findFirst.mockResolvedValue({
      id: 'ap-1',
    });
    await expect(service.check(actor(), EXAM, q, now)).resolves.toMatchObject({
      state: 'APPEALED',
      source: 'decision',
    });
    prisma.attendance_decision_appeals.findFirst.mockResolvedValue(null);
    // A programme that requires no attendance stays eligible.
    approvedRule(prisma, {
      ELIGIBILITY: { requires_attendance: false, attended_statuses: [] },
    });
    prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue(null);
    await expect(service.check(actor(), EXAM, q, now)).resolves.toMatchObject({
      state: 'ELIGIBLE',
      source: 'not_required',
    });
    // A missing rule is PENDING, never INELIGIBLE.
    approvedRule(prisma, {});
    const missing = await service.check(actor(), EXAM, q, now);
    expect(missing).toMatchObject({
      state: 'PENDING',
      source: 'policy_missing',
    });
    expect(missing.state).not.toBe('INELIGIBLE');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.attendance_sessions.count).not.toHaveBeenCalled();
  });
});

describe('feature 86 US proofs: US-86.7 academic exceptions', () => {
  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: INTENT,
    learner_id: LEARNER,
    exam_ref: EXAM,
    exam_version: 2,
    rule_id: RULE,
    exception_policy_id: POLICY,
    reason: 'documented hardship',
    evidence_refs: ['ev-1'],
    expires_at: '2026-12-01T00:00:00Z',
    ...over,
  });
  it('BP-BLUEPRINT-0540-001 US-86.7 a request needs the request capability, the learner in scope, evidence and an expiry inside the policy; a valid one is audited and scoped', async () => {
    const prisma = prismaMock();
    const service = new TertiaryExceptionsService(asPrisma(prisma));
    approvedRule(prisma, {
      ...ATT_RULE,
      EXCEPTION: { minimum_evidence_items: 1, max_validity_days: 60 },
    });
    grant(prisma);
    await expect(
      service.request(actor('admin-title'), dto(), now),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    grant(prisma, 'tertiary.attendance.exception.request');
    await expect(service.request(actor(), dto(), now)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    }); // wrong scope: learner not in leaf
    learnerExists(prisma);
    await expect(
      service.request(actor(), dto({ evidence_refs: [] }), now),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    await expect(
      service.request(
        actor(),
        dto({ expires_at: '2026-11-01T00:00:00Z' }),
        now,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    await expect(
      service.request(
        actor(),
        dto({ expires_at: '2027-03-01T00:00:00Z' }),
        now,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    expect(prisma.academic_exceptions.create).not.toHaveBeenCalled();

    prisma.academic_exceptions.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          ...data,
          id: 'ex-1',
          approved_by: null,
          decided_at: null,
          decision_intent_id: null,
          decision_digest: null,
        }),
    );
    await expect(service.request(actor(), dto(), now)).resolves.toMatchObject({
      state: 'REQUESTED',
      learner_id: LEARNER,
      exam_version: 2,
    });
    expect(
      prisma.academic_exceptions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      requested_by: actor().userId,
      state: 'REQUESTED',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);

    // Decide side: separation of duties, then a stale rule base.
    const REQUESTER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const APPROVER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const stored = {
      id: 'ex-1',
      learner_id: LEARNER,
      exam_ref: EXAM,
      exam_version: 2,
      rule_id: RULE,
      exception_policy_id: POLICY,
      reason: 'documented hardship',
      evidence_refs: ['ev-1'],
      state: 'REQUESTED',
      requested_by: REQUESTER,
      approved_by: null,
      expires_at: new Date('2026-12-01T00:00:00Z'),
      decided_at: null,
      supersedes_id: null,
      decision_intent_id: null,
      decision_digest: null,
    };
    const decision = {
      intent_id: INTENT,
      outcome: 'APPROVED' as const,
      reason: 'ok',
    };
    grant(prisma, 'tertiary.attendance.exception.approve');
    prisma.academic_exceptions.findFirst.mockResolvedValue(stored);
    await expect(
      service.decide(actor(REQUESTER), 'ex-1', decision, now),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED',
    });
    approvedRule(prisma, {
      EXCEPTION: { minimum_evidence_items: 1, max_validity_days: 60 },
    });
    await expect(
      service.decide(actor(APPROVER), 'ex-1', decision, now),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.BASE.STALE' });
    expect(prisma.academic_exceptions.updateMany).not.toHaveBeenCalled();
  });
});

describe('feature 86 US proofs: US-86.8 feature-phone check-in', () => {
  it('BP-BLUEPRINT-0541-001 US-86.8 a valid code under a swapped SIM or revoked disclosure creates no presence and touches no roster; a concurrent duplicate is a replay', async () => {
    const prisma = prismaMock();
    const verdict = (
      over: Partial<FeaturePhoneProviderVerdict> = {},
    ): FeaturePhoneProviderVerdict => ({
      authenticated: true,
      tenantId: TENANT,
      organizationId: SCHOOL,
      providerAccountRef: 'acct',
      accountBound: true,
      costAuthorityCurrent: true,
      identityBindingRef: 'bind',
      simSwapDetected: false,
      disclosureCurrent: true,
      ...over,
    });
    const make = (v: FeaturePhoneProviderVerdict) =>
      new TertiaryFeaturePhoneService(asPrisma(prisma), [
        {
          provider: 'sandbox',
          authenticate: () => Promise.resolve(true),
          verify: () => Promise.resolve(v),
        },
      ]);
    const message = {
      channel: 'SMS' as const,
      replay_key: 'r-1',
      msisdn_token: 't',
      code: 'OK1',
    };
    const msg = Buffer.from(JSON.stringify(message));
    prisma.feature_phone_checkins.create.mockResolvedValue({ id: 'c-1' });

    await expect(
      make(verdict({ simSwapDetected: true })).receive('sandbox', {}, msg),
    ).resolves.toEqual({ admitted: false, creates_presence: false });
    expect(
      prisma.feature_phone_checkins.create.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'DENIED',
      denial_code: 'sim_swap',
      channel: 'SMS',
    });
    prisma.feature_phone_checkins.create.mockClear();
    await expect(
      make(verdict({ disclosureCurrent: false })).receive(
        'sandbox',
        {},
        Buffer.from(JSON.stringify({ ...message, channel: 'USSD' })),
      ),
    ).resolves.toMatchObject({ creates_presence: false, admitted: false });
    expect(
      prisma.feature_phone_checkins.create.mock.calls[0][0].data,
    ).toMatchObject({ denial_code: 'disclosure_revoked', channel: 'USSD' });
    prisma.feature_phone_checkins.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(make(verdict()).receive('sandbox', {}, msg)).resolves.toEqual({
      admitted: false,
      creates_presence: false,
    });
    for (const [over, code] of [
      [{ identityBindingRef: null }, 'identity_unbound'],
      [{ accountBound: false }, 'provider_account_unbound'],
      [{ costAuthorityCurrent: false }, 'cost_authority_missing'],
    ] as const) {
      prisma.feature_phone_checkins.create.mockClear();
      prisma.feature_phone_checkins.create.mockResolvedValue({ id: 'c-2' });
      await expect(
        make(verdict(over)).receive('sandbox', {}, msg),
      ).resolves.toEqual({ admitted: false, creates_presence: false });
      expect(
        prisma.feature_phone_checkins.create.mock.calls[0][0].data,
      ).toMatchObject({ outcome: 'DENIED', denial_code: code });
    }
    // A pre-seen replay key is a replay: nothing is recorded at all.
    prisma.feature_phone_checkins.create.mockClear();
    prisma.feature_phone_checkins.findFirst.mockResolvedValue({ id: 'c-0' });
    await expect(make(verdict()).receive('sandbox', {}, msg)).resolves.toEqual({
      admitted: false,
      creates_presence: false,
    });
    expect(prisma.feature_phone_checkins.create).not.toHaveBeenCalled();
    // Native roster revalidation (current roster and school) is proven in
    // BP-ATTENDANCE-COMMIT-001.spec.ts (stale roster, school mismatch).
    expect(prisma.attendance_sessions.create).not.toHaveBeenCalled();
    expect(prisma.attendance_sessions.updateMany).not.toHaveBeenCalled();
    expect(prisma.students.create).not.toHaveBeenCalled();
  });
});

describe('feature 86 US proofs: US-86.9 capture-method harm evidence', () => {
  it('BP-BLUEPRINT-0542-001 US-86.9 one missing evidence kind blocks only that method, names exactly it, and keeps the accessible path', async () => {
    const prisma = prismaMock();
    const service = new TertiaryActivationEvidenceService(asPrisma(prisma));
    grant(prisma, 'tertiary.attendance.capture_method.evidence.record');
    prisma.capture_method_activation_evidence.findFirst.mockImplementation(
      (args: {
        where: { method: string; evidence_kind: string; measured: boolean };
      }) =>
        Promise.resolve(
          args.where.method === 'biometric.face' &&
            args.where.evidence_kind !== 'total_cost'
            ? {
                evidence_kind: args.where.evidence_kind,
                measured: true,
                expires_at: later,
              }
            : null,
        ),
    );
    await expect(
      service.methodActivation(actor(), 'biometric.face', now),
    ).resolves.toEqual({
      method: 'biometric.face',
      activatable: false,
      missing: ['total_cost'],
      stale: [],
      accessible_path_preserved: true,
    });
    const other = await service.methodActivation(
      actor(),
      'biometric.iris',
      now,
    );
    expect(other).toMatchObject({
      activatable: false,
      accessible_path_preserved: true,
    });
    expect(other.missing).toEqual([...CAPTURE_METHOD_EVIDENCE_KINDS]);
    expect(
      prisma.capture_method_activation_evidence.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          measured: true,
        }),
      }),
    );
    await expect(
      service.recordMethodEvidence(
        actor(),
        'biometric.face',
        {
          intent_id: INTENT,
          evidence_kind: 'total_cost',
          measured: true,
          measurement: {},
          evidence_ref: 'r',
          measured_at: later.toISOString(),
          expires_at: now.toISOString(),
        } as never,
        now,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
    expect(
      prisma.capture_method_activation_evidence.create,
    ).not.toHaveBeenCalled();
  });
});

describe('feature 86 US proofs: US-86.10 boundary cases before activation', () => {
  it('BP-BLUEPRINT-0543-001 US-86.10 the named boundary cases are required, reading needs the capability, and one blank recovery field keeps an operation inactive', async () => {
    const prisma = prismaMock();
    const service = new TertiaryActivationEvidenceService(asPrisma(prisma));
    await expect(
      service.boundaryCompleteness(actor(), 'exam.registration', now),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    expect(prisma.boundary_case_records.findFirst).not.toHaveBeenCalled();
    expect(TERTIARY_BOUNDARY_CASES).toEqual(
      expect.arrayContaining([
        'last_seat_and_waitlist_race',
        'zero_or_incomplete_denominator',
        'duplicate_or_conflicting_roster_replay',
        'same_key_different_payload',
        'add_drop_swap_interruption',
        'offline_queue_exhaustion',
        'provider_or_evidence_outage',
      ]),
    );
    grant(prisma, 'tertiary.attendance.boundary_case.record');
    const rec = (name: string, over: Record<string, unknown> = {}) => ({
      case_name: name,
      passed: true,
      expected_result: 'typed error',
      safe_signal: 'metric',
      containment: 'disable',
      recovery: 'retry',
      evidence_ref: 'run-1',
      ...over,
    });
    prisma.boundary_case_records.findFirst.mockImplementation(
      (a: { where: { case_name: string } }) =>
        Promise.resolve(
          rec(
            a.where.case_name,
            a.where.case_name === 'zero_or_incomplete_denominator'
              ? { evidence_ref: '' }
              : {},
          ),
        ),
    );
    await expect(
      service.boundaryCompleteness(actor(), 'exam.registration', now),
    ).resolves.toEqual({
      operation: 'exam.registration',
      complete: false,
      missing: ['zero_or_incomplete_denominator'],
    });
    expect(prisma.boundary_case_records.findFirst).toHaveBeenCalledTimes(
      TERTIARY_BOUNDARY_CASES.length,
    );
  });
});
