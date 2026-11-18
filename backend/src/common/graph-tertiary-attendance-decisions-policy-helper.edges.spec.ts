import {
  eligibilityDecisionAdmissible,
  engagementPublishable,
  exceptionAdmissible,
  examEligibilityState,
  noticeAdmitted,
  type TertiaryAttendanceProjection,
  type TertiaryEligibilityDecisionFacts,
  type TertiaryEligibilityRule,
  type TertiaryEngagementModel,
  type TertiaryExceptionFacts,
  type TertiaryNoticePolicy,
} from './graph-tertiary-attendance-decisions-policy-helper';

const rule: TertiaryEligibilityRule = {
  ruleVersionId: 'r1',
  requiresAttendance: true,
  attendedStatuses: ['PRESENT'],
};
const exam = { examRef: 'E1', examVersion: 2 };
const decision = (
  o: Partial<TertiaryEligibilityDecisionFacts> = {},
): TertiaryEligibilityDecisionFacts => ({
  state: 'ELIGIBLE',
  ruleVersionId: 'r1',
  examRef: 'E1',
  examVersion: 2,
  ...o,
});

describe('examEligibilityState', () => {
  it('is PENDING (never INELIGIBLE) without a rule or a decision', () => {
    expect(examEligibilityState(decision(), null, exam, false)).toEqual({
      state: 'PENDING',
      source: 'policy_missing',
    });
    expect(examEligibilityState(null, rule, exam, false)).toEqual({
      state: 'PENDING',
      source: 'no_decision',
    });
  });
  it('is ELIGIBLE when the programme does not require attendance', () => {
    expect(
      examEligibilityState(
        null,
        { ...rule, requiresAttendance: false },
        exam,
        true,
      ),
    ).toEqual({
      state: 'ELIGIBLE',
      source: 'not_required',
    });
  });
  it.each([
    ['other exam', { examRef: 'E9' }],
    ['other exam version', { examVersion: 1 }],
    ['other rule version', { ruleVersionId: 'r0' }],
  ])('treats a decision for %s as stale', (_n, patch) => {
    expect(examEligibilityState(decision(patch), rule, exam, false)).toEqual({
      state: 'PENDING',
      source: 'stale',
    });
  });
  it('an open appeal keeps APPEALED; otherwise the decision state is used', () => {
    expect(
      examEligibilityState(decision({ state: 'INELIGIBLE' }), rule, exam, true),
    ).toEqual({
      state: 'APPEALED',
      source: 'decision',
    });
    expect(
      examEligibilityState(
        decision({ state: 'INELIGIBLE' }),
        rule,
        exam,
        false,
      ),
    ).toEqual({
      state: 'INELIGIBLE',
      source: 'decision',
    });
  });
});

describe('eligibilityDecisionAdmissible', () => {
  const projection = (
    o: Partial<TertiaryAttendanceProjection> = {},
  ): TertiaryAttendanceProjection => ({
    learnerId: 'l1',
    statusCounts: { PRESENT: 8 },
    denominator: 10,
    isComplete: true,
    projectionVersion: 'p1',
    ...o,
  });
  const input = (o: Record<string, unknown> = {}) =>
    ({
      rule,
      projection: projection(),
      state: 'ELIGIBLE' as const,
      reason: 'meets threshold',
      expectedProjectionVersion: 'p1',
      ...o,
    }) as Parameters<typeof eligibilityDecisionAdmissible>[0];

  it('admits a complete, current projection with a reason', () => {
    expect(eligibilityDecisionAdmissible(input())).toEqual({ ok: true });
  });
  it('refuses in a fixed precedence: policy, reason, staleness, evidence', () => {
    expect(
      eligibilityDecisionAdmissible(input({ rule: null, reason: '' })),
    ).toEqual({
      ok: false,
      refusal: 'policy_missing',
    });
    expect(
      eligibilityDecisionAdmissible(
        input({ reason: '   ', expectedProjectionVersion: 'x' }),
      ),
    ).toEqual({
      ok: false,
      refusal: 'reason_required',
    });
    expect(
      eligibilityDecisionAdmissible(
        input({
          expectedProjectionVersion: 'x',
          projection: projection({ isComplete: false }),
        }),
      ),
    ).toEqual({ ok: false, refusal: 'stale' });
  });
  it.each([
    ['incomplete', { isComplete: false }],
    ['zero denominator', { denominator: 0 }],
  ])('refuses a verdict on %s evidence', (_n, patch) => {
    for (const state of ['ELIGIBLE', 'INELIGIBLE'] as const) {
      expect(
        eligibilityDecisionAdmissible(
          input({ state, projection: projection(patch) }),
        ),
      ).toEqual({
        ok: false,
        refusal: 'pending_evidence',
      });
    }
  });
  it('still admits a non-verdict state on incomplete evidence', () => {
    expect(
      eligibilityDecisionAdmissible(
        input({
          state: 'PENDING',
          projection: projection({ isComplete: false }),
        }),
      ),
    ).toEqual({ ok: true });
  });
});

describe('noticeAdmitted', () => {
  const policy: TertiaryNoticePolicy = {
    policyVersionId: 'p1',
    audiences: ['LEARNER', 'GUARDIAN'],
    channels: ['IN_APP', 'SMS'],
    authenticatedChannels: ['IN_APP'],
    wordingKeys: ['attendance.low'],
    locales: ['en', 'sw'],
  };
  const notice = {
    audience: 'GUARDIAN' as const,
    channel: 'IN_APP' as const,
    wordingKey: 'attendance.low',
    locale: 'en',
    carriesSensitivePercentage: true,
  };
  const current = {
    guardianRelationshipCurrent: true,
    preferenceCurrent: true,
  };
  const denial = (
    n = notice,
    a = current,
    p: TertiaryNoticePolicy | null = policy,
  ) => {
    const r = noticeAdmitted(n, a, p);
    return r.ok ? 'OK' : r.denial;
  };

  it('admits a fully compliant notice', () => {
    expect(denial()).toBe('OK');
  });
  it('denies each policy dimension that is not approved', () => {
    expect(denial(notice, current, null)).toBe('policy_missing');
    expect(denial(notice, current, { ...policy, audiences: ['LEARNER'] })).toBe(
      'audience_not_in_policy',
    );
    expect(denial({ ...notice, channel: 'EMAIL' }, current)).toBe(
      'channel_not_in_policy',
    );
    expect(denial({ ...notice, wordingKey: 'other' }, current)).toBe(
      'wording_not_in_policy',
    );
    expect(denial({ ...notice, locale: 'fr' }, current)).toBe(
      'locale_not_in_policy',
    );
  });
  it('requires a current guardian relationship only for guardians, and a current preference for all', () => {
    expect(
      denial(notice, { ...current, guardianRelationshipCurrent: false }),
    ).toBe('guardian_relationship_absent');
    expect(
      denial(
        { ...notice, audience: 'LEARNER' },
        { guardianRelationshipCurrent: false, preferenceCurrent: true },
      ),
    ).toBe('OK');
    expect(denial(notice, { ...current, preferenceCurrent: false })).toBe(
      'preference_withdrawn',
    );
  });
  it('never sends a sensitive percentage on an unauthenticated channel', () => {
    expect(denial({ ...notice, channel: 'SMS' })).toBe(
      'sensitive_on_unauthenticated_channel',
    );
    expect(
      denial({ ...notice, channel: 'SMS', carriesSensitivePercentage: false }),
    ).toBe('OK');
  });
});

describe('engagementPublishable', () => {
  const model: TertiaryEngagementModel = {
    modelVersion: 'm1',
    purpose: 'support',
    approved: true,
    purposeWithdrawn: false,
    minimumCohort: 10,
    biasEvidenceValid: true,
  };
  const cohort = { size: 10, sourceComplete: true };

  it('publishes only when every condition holds, at exactly the minimum cohort', () => {
    expect(engagementPublishable(model, cohort)).toEqual({ publish: true });
  });
  it('suppresses an unapproved or missing model without human review', () => {
    const expected = {
      publish: false,
      suppression: 'model_not_approved',
      humanReview: false,
    };
    expect(engagementPublishable(null, cohort)).toEqual(expected);
    expect(
      engagementPublishable({ ...model, approved: false }, cohort),
    ).toEqual(expected);
  });
  it('routes every other suppression to human review, in precedence order', () => {
    expect(
      engagementPublishable(
        { ...model, purposeWithdrawn: true, biasEvidenceValid: false },
        cohort,
      ),
    ).toEqual({
      publish: false,
      suppression: 'purpose_withdrawn',
      humanReview: true,
    });
    expect(
      engagementPublishable(
        { ...model, biasEvidenceValid: false },
        { size: 1, sourceComplete: false },
      ),
    ).toEqual({
      publish: false,
      suppression: 'bias_evidence_invalid',
      humanReview: true,
    });
    expect(
      engagementPublishable(model, { size: 1, sourceComplete: false }),
    ).toEqual({
      publish: false,
      suppression: 'source_incomplete',
      humanReview: true,
    });
    expect(
      engagementPublishable(model, { size: 9, sourceComplete: true }),
    ).toEqual({
      publish: false,
      suppression: 'below_minimum_cohort',
      humanReview: true,
    });
  });
});

describe('exceptionAdmissible', () => {
  const NOW = new Date('2026-06-01T00:00:00Z');
  const exception: TertiaryExceptionFacts = {
    learnerId: 'l1',
    examRef: 'E1',
    examVersion: 2,
    ruleVersionId: 'r1',
    requestedBy: 'req',
    reason: 'illness',
    evidenceRefs: ['ev1'],
    expiresAt: new Date('2026-07-01T00:00:00Z'),
  };
  const approver = { userId: 'appr', holdsExceptionCapability: true };
  const scope = {
    learnerId: 'l1',
    examRef: 'E1',
    examVersion: 2,
    ruleVersionId: 'r1',
  };
  const refusal = (
    e = exception,
    a = approver,
    s: typeof scope | undefined = undefined,
  ) => {
    const r = exceptionAdmissible(e, a, NOW, s);
    return r.ok ? 'OK' : r.refusal;
  };

  it('admits a well-formed exception bound to its exact scope', () => {
    expect(refusal()).toBe('OK');
    expect(refusal(exception, approver, scope)).toBe('OK');
  });
  it('refuses without capability, for self-approval, and for missing reason or evidence', () => {
    expect(
      refusal(exception, { ...approver, holdsExceptionCapability: false }),
    ).toBe('capability_missing');
    expect(
      refusal(exception, { userId: 'req', holdsExceptionCapability: true }),
    ).toBe('separation_of_duties');
    expect(refusal({ ...exception, reason: '  ' })).toBe('reason_required');
    expect(refusal({ ...exception, evidenceRefs: [] })).toBe(
      'evidence_required',
    );
  });
  it('refuses an exception expiring at or before now', () => {
    expect(refusal({ ...exception, expiresAt: NOW })).toBe('expired');
    expect(
      refusal({ ...exception, expiresAt: new Date('2026-05-01T00:00:00Z') }),
    ).toBe('expired');
  });
  it.each([
    ['learner', { learnerId: 'l2' }],
    ['exam', { examRef: 'E9' }],
    ['exam version', { examVersion: 3 }],
    ['rule version', { ruleVersionId: 'r2' }],
  ])('refuses a different %s as wrong scope', (_n, patch) => {
    expect(refusal(exception, approver, { ...scope, ...patch })).toBe(
      'wrong_scope',
    );
  });
});
