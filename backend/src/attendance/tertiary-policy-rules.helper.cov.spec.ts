import {
  parseEligibilityRule,
  parseEngagementModel,
  parseExceptionPolicy,
  parseExcuseRule,
  parseNoticePolicy,
} from './tertiary-policy-rules.helper';

const row = (rule: unknown) => ({ id: 'rule-1', version_no: 1, rule });

describe('tertiary policy rule parsers', () => {
  it('rejects a notice policy missing a required list', () => {
    expect(
      parseNoticePolicy(
        row({
          channels: ['IN_APP'],
          authenticated_channels: ['IN_APP'],
          wording_keys: ['k'],
          locales: ['en'],
        }),
      ),
    ).toBeNull();
  });

  it('rejects an exception policy whose bounds are not positive integers', () => {
    expect(
      parseExceptionPolicy(
        row({ minimum_evidence_items: 0, max_validity_days: 1 }),
      ),
    ).toBeNull();
    expect(
      parseExceptionPolicy(
        row({ minimum_evidence_items: 1.5, max_validity_days: 1 }),
      ),
    ).toBeNull();
    expect(
      parseExceptionPolicy(
        row({ minimum_evidence_items: 1, max_validity_days: '2' }),
      ),
    ).toBeNull();
  });

  it('accepts a positive integer exception policy', () => {
    expect(
      parseExceptionPolicy(
        row({ minimum_evidence_items: 1, max_validity_days: 30 }),
      ),
    ).toEqual({
      policyVersionId: 'rule-1',
      minimumEvidenceItems: 1,
      maxValidityDays: 30,
    });
  });
});

describe('tertiary policy rule parsers rejecting malformed rules', () => {
  const noticeBase = {
    audiences: ['LEARNER'],
    channels: ['IN_APP'],
    authenticated_channels: ['IN_APP'],
    wording_keys: ['k'],
    locales: ['en'],
  };

  it('parses a valid eligibility rule and refuses a missing or non-list attended set', () => {
    expect(
      parseEligibilityRule(
        row({ requires_attendance: true, attended_statuses: ['PRESENT'] }),
      ),
    ).toEqual({
      ruleVersionId: 'rule-1',
      requiresAttendance: true,
      attendedStatuses: ['PRESENT'],
    });
    expect(parseEligibilityRule(row({ requires_attendance: true }))).toBeNull();
    expect(
      parseEligibilityRule(
        row({ requires_attendance: true, attended_statuses: ['PRESENT', 3] }),
      ),
    ).toBeNull();
    expect(
      parseEligibilityRule(
        row({ requires_attendance: 'yes', attended_statuses: [] }),
      ),
    ).toBeNull();
    expect(parseEligibilityRule(null)).toBeNull();
    expect(parseEligibilityRule(row([1]))).toBeNull();
  });

  it('refuses a notice policy with an unknown channel or audience and accepts a valid one', () => {
    expect(
      parseNoticePolicy(row({ ...noticeBase, channels: ['CARRIER_PIGEON'] })),
    ).toBeNull();
    expect(
      parseNoticePolicy(
        row({ ...noticeBase, authenticated_channels: ['CARRIER_PIGEON'] }),
      ),
    ).toBeNull();
    expect(
      parseNoticePolicy(row({ ...noticeBase, audiences: ['EVERYONE'] })),
    ).toBeNull();
    expect(parseNoticePolicy(null)).toBeNull();
    expect(parseNoticePolicy(row(noticeBase))).toEqual({
      policyVersionId: 'rule-1',
      audiences: ['LEARNER'],
      channels: ['IN_APP'],
      authenticatedChannels: ['IN_APP'],
      wordingKeys: ['k'],
      locales: ['en'],
    });
  });

  it('parses an excuse rule only with both lists and a boolean evidence flag', () => {
    const ok = {
      reason_categories: ['MEDICAL'],
      denominator_effects: ['EXCLUDE'],
      minimum_evidence_required: false,
    };
    expect(parseExcuseRule(row(ok))).toEqual({
      ruleVersionId: 'rule-1',
      reasonCategories: ['MEDICAL'],
      denominatorEffects: ['EXCLUDE'],
      minimumEvidenceRequired: false,
    });
    expect(
      parseExcuseRule(row({ ...ok, reason_categories: undefined })),
    ).toBeNull();
    expect(
      parseExcuseRule(row({ ...ok, denominator_effects: 'EXCLUDE' })),
    ).toBeNull();
    expect(
      parseExcuseRule(row({ ...ok, minimum_evidence_required: 'no' })),
    ).toBeNull();
    expect(parseExcuseRule(null)).toBeNull();
  });

  it('parses an engagement model only with a valid purpose, cohort and flags', () => {
    const ok = {
      purpose: 'support',
      minimum_cohort: 5,
      purpose_withdrawn: false,
      bias_evidence_valid: true,
    };
    expect(parseEngagementModel(row(ok))).toEqual({
      modelVersion: 'rule-1:1',
      purpose: 'support',
      approved: true,
      purposeWithdrawn: false,
      minimumCohort: 5,
      biasEvidenceValid: true,
    });
    expect(parseEngagementModel(row({ ...ok, minimum_cohort: 0 }))).toBeNull();
    expect(
      parseEngagementModel(row({ ...ok, minimum_cohort: 2.5 })),
    ).toBeNull();
    expect(parseEngagementModel(row({ ...ok, purpose: 7 }))).toBeNull();
    expect(
      parseEngagementModel(row({ ...ok, purpose_withdrawn: 'no' })),
    ).toBeNull();
    expect(
      parseEngagementModel(row({ ...ok, bias_evidence_valid: null })),
    ).toBeNull();
    expect(parseEngagementModel(null)).toBeNull();
  });

  it('refuses an exception policy from a null row', () => {
    expect(parseExceptionPolicy(null)).toBeNull();
  });
});
