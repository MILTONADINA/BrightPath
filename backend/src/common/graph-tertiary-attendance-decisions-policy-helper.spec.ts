import {
  boundaryCasesComplete,
  engagementPublishable,
  examEligibilityState,
  exceptionAdmissible,
  excuseOutcomeVisibility,
  featurePhonePresence,
  lateStateFor,
  methodActivationBlockers,
  noticeAdmitted,
  percentageCreatesNothing,
  projectionNumerator,
  TERTIARY_BOUNDARY_CASES,
  CAPTURE_METHOD_EVIDENCE_KINDS,
  type TertiaryAttendanceProjection,
  type TertiaryEligibilityRule,
  type TertiaryNoticePolicy,
} from './graph-tertiary-attendance-decisions-policy-helper';

const lowProjection: TertiaryAttendanceProjection = {
  learnerId: 'learner-1',
  statusCounts: { PRESENT: 1, ABSENT: 9 },
  denominator: 10,
  isComplete: true,
  projectionVersion: 'pv-1',
};
const rule: TertiaryEligibilityRule = {
  ruleVersionId: 'rule-1',
  requiresAttendance: true,
  attendedStatuses: ['PRESENT'],
};
const noticePolicy: TertiaryNoticePolicy = {
  policyVersionId: 'np-1',
  audiences: ['LEARNER', 'GUARDIAN'],
  channels: ['IN_APP', 'SMS'],
  authenticatedChannels: ['IN_APP'],
  wordingKeys: ['attendance.advisory'],
  locales: ['en'],
};
const now = new Date('2026-11-10T10:00:00Z');
const later = new Date('2026-12-10T10:00:00Z');

describe('BPB-TERTIARY-ATTENDANCE-DECISIONS policy', () => {
  it('BP-BLUEPRINT-0530-AC-001 Low attendance percentage without a decision contract creates no bar or warning', () => {
    expect(percentageCreatesNothing(lowProjection, null)).toEqual({
      decisions: 0,
      warnings: 0,
      bars: 0,
      signal: 'policy_missing',
    });
    expect(percentageCreatesNothing(lowProjection, rule).decisions).toBe(0);
    expect(projectionNumerator(lowProjection, null)).toBeNull();
    expect(projectionNumerator(lowProjection, rule)).toBe(1);
  });

  it('BP-BLUEPRINT-0531-AC-001 Warning queued then guardian relationship revoked denies delivery', () => {
    const notice = {
      audience: 'GUARDIAN' as const,
      channel: 'IN_APP' as const,
      wordingKey: 'attendance.advisory',
      locale: 'en',
      carriesSensitivePercentage: true,
    };
    expect(
      noticeAdmitted(
        notice,
        { guardianRelationshipCurrent: true, preferenceCurrent: true },
        noticePolicy,
      ),
    ).toEqual({ ok: true });
    expect(
      noticeAdmitted(
        notice,
        { guardianRelationshipCurrent: false, preferenceCurrent: true },
        noticePolicy,
      ),
    ).toEqual({ ok: false, denial: 'guardian_relationship_absent' });
    expect(
      noticeAdmitted(
        { ...notice, audience: 'LEARNER', channel: 'SMS' },
        { guardianRelationshipCurrent: false, preferenceCurrent: true },
        noticePolicy,
      ),
    ).toEqual({ ok: false, denial: 'sensitive_on_unauthenticated_channel' });
    expect(
      noticeAdmitted(
        notice,
        { guardianRelationshipCurrent: true, preferenceCurrent: true },
        null,
      ),
    ).toEqual({ ok: false, denial: 'policy_missing' });
  });

  it('BP-BLUEPRINT-0532-AC-001 Ordinary lecturer sees the operational outcome only for an approved absence', () => {
    const excuse = {
      outcome: 'APPROVED' as const,
      denominatorEffect: 'EXCLUDED',
      evidence: [
        { scanState: 'CLEAN' as const, reference: 'ev-clean' },
        { scanState: 'QUARANTINED' as const, reference: 'ev-quarantined' },
      ],
    };
    const lecturerView = excuseOutcomeVisibility('LECTURER', excuse);
    expect(lecturerView).toEqual({
      outcome: 'APPROVED',
      denominatorEffect: 'EXCLUDED',
    });
    expect(lecturerView).not.toHaveProperty('evidence');
    expect(
      excuseOutcomeVisibility('HEALTH_EVIDENCE_REVIEWER', excuse).evidence,
    ).toEqual([
      { scanState: 'CLEAN', reference: 'ev-clean' },
      { scanState: 'QUARANTINED', reference: null },
    ]);
  });

  it('BP-BLUEPRINT-0533-AC-001 Removing the grace and late policy leaves no default grace or late conversion', () => {
    for (const minutes of [0, 1, 5, 10, 15, 60]) {
      expect(lateStateFor(null, minutes)).toEqual({
        state: 'NO_LATE_SEMANTICS',
        minutes,
      });
    }
    const policy = {
      graceIntervalMinutes: 7,
      lateStateMeaning: 'late-arrival',
    };
    expect(lateStateFor(policy, 7).state).toBe('ON_TIME');
    expect(lateStateFor(policy, 8).state).toBe('LATE');
  });

  it('BP-BLUEPRINT-0538-AC-001 Engagement risk is not published without an approved model; approved output is minimum-cohort and contestable', () => {
    const model = {
      modelVersion: 'm-1',
      purpose: 'learner-support',
      approved: true,
      purposeWithdrawn: false,
      minimumCohort: 12,
      biasEvidenceValid: true,
    };
    expect(
      engagementPublishable(null, { size: 100, sourceComplete: true }),
    ).toMatchObject({
      publish: false,
      suppression: 'model_not_approved',
    });
    expect(
      engagementPublishable(model, { size: 11, sourceComplete: true }),
    ).toMatchObject({
      publish: false,
      suppression: 'below_minimum_cohort',
      humanReview: true,
    });
    expect(
      engagementPublishable(
        { ...model, biasEvidenceValid: false },
        { size: 50, sourceComplete: true },
      ),
    ).toMatchObject({ publish: false, suppression: 'bias_evidence_invalid' });
    expect(
      engagementPublishable(model, { size: 12, sourceComplete: true }),
    ).toEqual({ publish: true });
  });

  it('BP-BLUEPRINT-0539-AC-001 Pending evidence or an appeal keeps the matching decision state instead of a raw percentage', () => {
    const exam = { examRef: 'exam-1', examVersion: 2 };
    const decision = {
      state: 'PENDING' as const,
      ruleVersionId: 'rule-1',
      ...exam,
    };
    expect(examEligibilityState(decision, rule, exam, false)).toEqual({
      state: 'PENDING',
      source: 'decision',
    });
    expect(
      examEligibilityState(
        { ...decision, state: 'INELIGIBLE' },
        rule,
        exam,
        true,
      ),
    ).toEqual({ state: 'APPEALED', source: 'decision' });
    expect(examEligibilityState(null, null, exam, false)).toEqual({
      state: 'PENDING',
      source: 'policy_missing',
    });
    expect(
      examEligibilityState(
        null,
        { ...rule, requiresAttendance: false },
        exam,
        false,
      ),
    ).toEqual({ state: 'ELIGIBLE', source: 'not_required' });
    expect(
      examEligibilityState({ ...decision, examVersion: 1 }, rule, exam, false),
    ).toEqual({ state: 'PENDING', source: 'stale' });
  });

  it('BP-BLUEPRINT-0540-AC-001 Admin title without the exception capability is denied; valid override enforces reason, evidence, expiry and separation of duties', () => {
    const exception = {
      learnerId: 'learner-1',
      examRef: 'exam-1',
      examVersion: 2,
      ruleVersionId: 'rule-1',
      requestedBy: 'lecturer-1',
      reason: 'documented hardship',
      evidenceRefs: ['ev-1'],
      expiresAt: later,
    };
    expect(
      exceptionAdmissible(
        exception,
        { userId: 'admin-1', holdsExceptionCapability: false },
        now,
      ),
    ).toEqual({ ok: false, refusal: 'capability_missing' });
    expect(
      exceptionAdmissible(
        exception,
        { userId: 'lecturer-1', holdsExceptionCapability: true },
        now,
      ),
    ).toEqual({ ok: false, refusal: 'separation_of_duties' });
    expect(
      exceptionAdmissible(
        { ...exception, expiresAt: now },
        { userId: 'a-1', holdsExceptionCapability: true },
        now,
      ),
    ).toEqual({ ok: false, refusal: 'expired' });
    expect(
      exceptionAdmissible(
        { ...exception, evidenceRefs: [] },
        { userId: 'a-1', holdsExceptionCapability: true },
        now,
      ),
    ).toEqual({ ok: false, refusal: 'evidence_required' });
    expect(
      exceptionAdmissible(
        exception,
        { userId: 'a-1', holdsExceptionCapability: true },
        now,
        {
          learnerId: 'learner-1',
          examRef: 'exam-1',
          examVersion: 3,
          ruleVersionId: 'rule-1',
        },
      ),
    ).toEqual({ ok: false, refusal: 'wrong_scope' });
    expect(
      exceptionAdmissible(
        exception,
        { userId: 'a-1', holdsExceptionCapability: true },
        now,
      ),
    ).toEqual({ ok: true });
  });

  it('BP-BLUEPRINT-0541-AC-001 Valid SMS code under a swapped SIM creates no presence', () => {
    const base = {
      channel: 'SMS' as const,
      providerAuthenticated: true,
      providerAccountBound: true,
      costAuthorityCurrent: true,
      identityBound: true,
      simSwapDetected: false,
      replayKeySeen: false,
      disclosureCurrent: true,
    };
    expect(featurePhonePresence({ ...base, simSwapDetected: true })).toEqual({
      admitted: false,
      createsPresence: false,
      denial: 'sim_swap',
    });
    expect(featurePhonePresence(base)).toEqual({
      admitted: true,
      createsPresence: false,
    });
    expect(
      featurePhonePresence({ ...base, replayKeySeen: true }),
    ).toMatchObject({ denial: 'replay' });
  });

  it('BP-BLUEPRINT-0542-AC-001 Biometric activation without measured evidence stays unavailable with the accessible path intact', () => {
    const none = methodActivationBlockers([], now);
    expect(none.activatable).toBe(false);
    expect(none.missing).toEqual([...CAPTURE_METHOD_EVIDENCE_KINDS]);
    expect(none.accessiblePathPreserved).toBe(true);
    const marketing = methodActivationBlockers(
      CAPTURE_METHOD_EVIDENCE_KINDS.map((kind) => ({
        kind,
        measured: false,
        expiresAt: later,
      })),
      now,
    );
    expect(marketing.activatable).toBe(false);
    const staleOne = methodActivationBlockers(
      CAPTURE_METHOD_EVIDENCE_KINDS.map((kind) => ({
        kind,
        measured: true,
        expiresAt: kind === 'demographic_bias' ? now : later,
      })),
      now,
    );
    expect(staleOne).toMatchObject({
      activatable: false,
      missing: [],
      stale: ['demographic_bias'],
    });
  });

  it('BP-BLUEPRINT-0543-AC-001 Boundary cases must pass before each enabled operation', () => {
    const full = TERTIARY_BOUNDARY_CASES.map((caseName) => ({
      caseName,
      passed: true,
      expectedResult: 'denied 404',
      safeSignal: 'counter',
      containment: 'operation disabled',
      recovery: 'retry after fix',
      evidenceRef: `ev-${caseName}`,
    }));
    expect(boundaryCasesComplete('eligibility.decide', full)).toEqual({
      operation: 'eligibility.decide',
      complete: true,
      missing: [],
    });
    const failed = full.map((c) =>
      c.caseName === 'zero_or_incomplete_denominator'
        ? { ...c, passed: false }
        : c,
    );
    expect(boundaryCasesComplete('eligibility.decide', failed).missing).toEqual(
      ['zero_or_incomplete_denominator'],
    );
    const blankRecovery = full.map((c) =>
      c.caseName === 'device_loss' ? { ...c, recovery: ' ' } : c,
    );
    expect(
      boundaryCasesComplete('eligibility.decide', blankRecovery).complete,
    ).toBe(false);
  });
});
