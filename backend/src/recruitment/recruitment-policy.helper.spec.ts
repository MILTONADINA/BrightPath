import {
  APPLICATION_FIELD_ALLOWLIST,
  CONVERSION_SIDE_EFFECTS,
  OFFER_STATES,
  RECRUITMENT_REFUSAL,
  SUBMISSION_SIDE_EFFECTS,
  SUPERSESSION_SIDE_EFFECTS,
  appealRetainsOriginal,
  appendCorrectionVersion,
  applyDeliveryResult,
  checkUsableForDecision,
  compareDecimalStrings,
  decideSubmission,
  evaluateAssessment,
  evaluateDecision,
  evaluatePublication,
  fileReferenceUsable,
  planConversion,
  requisitionMissingParts,
  reviewRemainsValid,
  screenApplicationCompleteness,
  screenApplicationFields,
  supersedeRequisition,
  transitionOffer,
  type DecisionFacts,
  type PublicationFacts,
  type RequisitionDraft,
} from './recruitment-policy.helper';

const COMPLETE_DRAFT: RequisitionDraft = {
  purpose: 'Form teacher for grade 4',
  essential_criteria: ['Teaching certificate', 'Two years experience'],
  location: 'Main campus',
  terms_ref: 'terms-2026-v1',
  compensation_min: '1200.00',
  compensation_max: '1500.0000',
  currency: 'KES',
  reviewer_ids: ['reviewer-a', 'reviewer-b'],
  conflict_declarations: [],
  outreach_channels: ['school-website'],
};

function publication(
  overrides: Partial<PublicationFacts> = {},
): PublicationFacts {
  return {
    draft: COMPLETE_DRAFT,
    requisitionTenantId: 'tenant-1',
    requisitionOrganizationId: 'school-a',
    actorTenantId: 'tenant-1',
    actorOrganizationId: 'school-a',
    actorHasPublishCapability: true,
    actorConflicted: false,
    reviewedVersion: 3,
    currentVersion: 3,
    approvedPolicyVersion: 7,
    currentPolicyVersion: 7,
    ...overrides,
  };
}

function decision(overrides: Partial<DecisionFacts> = {}): DecisionFacts {
  return {
    actorIsHuman: true,
    actorHasDecideCapability: true,
    actorConflicted: false,
    applicationVersion: 2,
    currentApplicationVersion: 2,
    evidenceDigest: 'digest-ev-1',
    currentEvidenceDigest: 'digest-ev-1',
    criteriaVersion: 4,
    currentCriteriaVersion: 4,
    reasons: ['Meets essential criterion 1 (certificate sighted)'],
    decisionAlreadyRecorded: false,
    ...overrides,
  };
}

// ------------------------------------------------ anchored D2 policy rows

it('policy: BP-EMPLOYMENT-CONVERSION-AC-001: Retry onboarding after ambiguous response and changed authority', () => {
  const first = planConversion({
    offerState: 'accepted',
    existingConversion: null,
    approverAuthorized: true,
  });
  expect(first).toEqual({ kind: 'create', creates: ['employment'] });
  // Ambiguous response: the first attempt is in progress, the approver lost authority.
  const unauthorized = planConversion({
    offerState: 'accepted',
    existingConversion: { state: 'in_progress' },
    approverAuthorized: false,
  });
  expect(unauthorized).toEqual({
    kind: 'refuse',
    reason: RECRUITMENT_REFUSAL.CONVERSION_APPROVER_NOT_AUTHORIZED,
  });
  // A new approver resumes the same conversion; a completed one is reused.
  expect(
    planConversion({
      offerState: 'accepted',
      existingConversion: { state: 'in_progress' },
      approverAuthorized: true,
    }),
  ).toEqual({ kind: 'resume', creates: ['employment'] });
  expect(
    planConversion({
      offerState: 'accepted',
      existingConversion: { state: 'completed' },
      approverAuthorized: false,
    }),
  ).toEqual({ kind: 'reuse_completed' });
});

it('policy: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response', () => {
  const base = {
    state: 'issued' as const,
    version: 1,
    expectedVersion: 1,
    winningIntentId: null,
  };
  const accepted = transitionOffer({
    ...base,
    action: 'accept',
    intentId: 'intent-accept-01',
  });
  expect(accepted).toMatchObject({
    ok: true,
    nextState: 'accepted',
    nextVersion: 2,
    replay: false,
  });
  // The losing withdraw sees a typed conflict against the accepted version.
  const loser = transitionOffer({
    state: 'accepted',
    version: 2,
    expectedVersion: 1,
    action: 'withdraw',
    winningIntentId: 'intent-accept-01',
    intentId: 'intent-withdraw-01',
  });
  expect(loser).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.OFFER_CONFLICT,
  });
  // The lost response replays the winning intent with the same outcome.
  expect(
    transitionOffer({
      state: 'accepted',
      version: 2,
      expectedVersion: 1,
      action: 'accept',
      winningIntentId: 'intent-accept-01',
      intentId: 'intent-accept-01',
    }),
  ).toMatchObject({
    ok: true,
    nextState: 'accepted',
    nextVersion: 2,
    replay: true,
  });
  // A failed notification changes nothing about the terms.
  const failed = applyDeliveryResult(
    { state: 'accepted', version: 2, termsDigest: 'terms-d1' },
    { accepted: false, receiptId: null },
  );
  expect(failed.delivery).toBe('failed');
  expect(failed.offer).toEqual({
    state: 'accepted',
    version: 2,
    termsDigest: 'terms-d1',
  });
});

it('policy: BP-RECRUITMENT-ASSESSMENT-RIGHTS-AC-001: Interviewers use the same approved criterion version and minimized notes', () => {
  const ok = evaluateAssessment({
    criterionVersion: 5,
    approvedCriterionVersion: 5,
    scores: { teaching: 3 },
    notes: 'Demonstrated lesson plan',
    accommodationNote: 'Interview in a ground-floor room',
  });
  expect(ok.ok).toBe(true);
  // Accommodations are returned separately, never inside the scorecard or notes.
  expect(ok.scorecard).toEqual({
    criterion_version: 5,
    scores: { teaching: 3 },
  });
  expect(JSON.stringify(ok.scorecard)).not.toContain('ground-floor');
  expect(ok.accommodations).toBe('Interview in a ground-floor room');
  expect(
    evaluateAssessment({
      criterionVersion: 4,
      approvedCriterionVersion: 5,
      scores: {},
      notes: null,
      accommodationNote: null,
    }),
  ).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.ASSESSMENT_CRITERION_MISMATCH,
  });
  // A disputed background source is never usable for a decision.
  expect(
    checkUsableForDecision({
      basis: 'consent',
      verifiedSource: true,
      relevanceRecorded: true,
      disputeState: 'open',
    }),
  ).toEqual({ ok: false, reason: RECRUITMENT_REFUSAL.CHECK_NOT_USABLE });
});

it('policy: BP-RECRUITMENT-CRITERIA-AC-001: Publish a requisition only when versioned job purpose, essential criteria, location/terms', () => {
  for (const field of [
    'purpose',
    'essential_criteria',
    'location',
    'terms_ref',
  ] as const) {
    const missing = requisitionMissingParts({
      ...COMPLETE_DRAFT,
      [field]: null,
    });
    expect(missing).toContain(field);
    expect(
      evaluatePublication(
        publication({ draft: { ...COMPLETE_DRAFT, [field]: null } }),
      ),
    ).toEqual({
      ok: false,
      reason: RECRUITMENT_REFUSAL.REQUISITION_INCOMPLETE,
      detail: [field],
    });
  }
  expect(evaluatePublication(publication())).toEqual({ ok: true });
  // An edit after review invalidates the earlier review.
  expect(reviewRemainsValid(3, 4)).toBe(false);
});

it('policy: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo', () => {
  const screen = screenApplicationFields({
    full_name: 'A. Applicant',
    contact_email: 'a@example.test',
    religion: 'not stated',
    photo: 'data:image/png;base64,AAAA',
    'Health ': 'asthma',
  });
  expect(screen.verdict).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.APPLICATION_FIELD_NOT_PERMITTED,
    detail: [
      'field_not_permitted',
      'field_not_permitted',
      'field_not_permitted',
    ],
  });
  expect(screen.rejected).toEqual(['religion', 'photo', 'Health ']);
  expect(Object.keys(screen.accepted)).toEqual(['full_name', 'contact_email']);
  for (const key of ['religion', 'photo', 'health', 'age', 'credit_history']) {
    expect(APPLICATION_FIELD_ALLOWLIST).not.toContain(key);
  }
});

it('policy: BP-RECRUITMENT-HUMAN-DECISION-AC-001: A completeness or factual calculation cannot auto-rank, recommend', () => {
  const calc = screenApplicationCompleteness(['full_name', 'contact_email'], {
    full_name: 'A. Applicant',
  });
  expect(calc).toEqual({ missing: ['contact_email'], decision: null });
  // A calculation has no reviewer and therefore cannot decide.
  expect(evaluateDecision(decision({ actorIsHuman: false }))).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.DECISION_NOT_HUMAN,
  });
});

it('policy: BP-RECRUITMENT-CRITERIA-AC-002: Given a complete approved requisition draft, the authorized actor publishes exactly that version', () => {
  expect(evaluatePublication(publication())).toEqual({ ok: true });
  expect(
    evaluatePublication(publication({ requisitionOrganizationId: 'school-b' })),
  ).toEqual({ ok: false, reason: RECRUITMENT_REFUSAL.REQUISITION_SCOPE });
  expect(evaluatePublication(publication({ actorConflicted: true }))).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.REQUISITION_ACTOR_CONFLICTED,
  });
  expect(
    evaluatePublication(publication({ approvedPolicyVersion: 6 })),
  ).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.REQUISITION_STALE,
  });
  expect(
    evaluatePublication(
      publication({ draft: { ...COMPLETE_DRAFT, compensation_min: null } }),
    ),
  ).toMatchObject({
    ok: false,
    reason: RECRUITMENT_REFUSAL.REQUISITION_INCOMPLETE,
  });
  expect(supersedeRequisition({ version: 3, status: 'published' })).toEqual({
    ok: true,
    nextVersion: 4,
    priorStatus: 'superseded',
  });
  expect(SUPERSESSION_SIDE_EFFECTS).toEqual({
    submitsApplications: false,
    decidesApplicants: false,
    dispatchesOutreach: false,
  });
});

it('policy: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published', () => {
  const first = decideSubmission({
    intentId: 'intent-apply-01',
    digest: 'd-app-1',
    prior: [],
    contactMatchCount: 0,
  });
  expect(first).toEqual({ kind: 'create', duplicateReviewFlag: false });
  const replay = decideSubmission({
    intentId: 'intent-apply-01',
    digest: 'd-app-1',
    prior: [
      {
        intentId: 'intent-apply-01',
        digest: 'd-app-1',
        applicationId: 'app-1',
      },
    ],
    contactMatchCount: 1,
  });
  expect(replay).toEqual({ kind: 'replay', applicationId: 'app-1' });
  // A second applicant with the same contact is a separate application for human review.
  expect(
    decideSubmission({
      intentId: 'intent-apply-02',
      digest: 'd-app-2',
      prior: [
        {
          intentId: 'intent-apply-01',
          digest: 'd-app-1',
          applicationId: 'app-1',
        },
      ],
      contactMatchCount: 1,
    }),
  ).toEqual({ kind: 'create', duplicateReviewFlag: true });
  expect(
    decideSubmission({
      intentId: 'intent-apply-01',
      digest: 'd-app-changed',
      prior: [
        {
          intentId: 'intent-apply-01',
          digest: 'd-app-1',
          applicationId: 'app-1',
        },
      ],
      contactMatchCount: 0,
    }),
  ).toEqual({
    kind: 'mismatch',
    reason: RECRUITMENT_REFUSAL.APPLICATION_REPLAY_MISMATCH,
  });
});

it('policy: BP-RECRUITMENT-HUMAN-DECISION-AC-002: An authorized conflict-checked reviewer records one decision and its source-linked reasons using', () => {
  // The authorized, non-conflicted human reviewer bound to the current
  // application, evidence and criterion versions may record the decision.
  expect(evaluateDecision(decision())).toEqual({ ok: true });
  // Every precondition refuses with its own typed reason; none overwrites.
  const refusals: Array<[Partial<DecisionFacts>, string]> = [
    [{ actorIsHuman: false }, RECRUITMENT_REFUSAL.DECISION_NOT_HUMAN],
    [
      { actorHasDecideCapability: false },
      RECRUITMENT_REFUSAL.DECISION_NOT_AUTHORIZED,
    ],
    [
      { actorConflicted: true },
      RECRUITMENT_REFUSAL.DECISION_REVIEWER_CONFLICTED,
    ],
    [{ applicationVersion: 1 }, RECRUITMENT_REFUSAL.DECISION_STALE_EVIDENCE],
    [
      { currentEvidenceDigest: 'digest-ev-2' },
      RECRUITMENT_REFUSAL.DECISION_STALE_EVIDENCE,
    ],
    [{ criteriaVersion: 3 }, RECRUITMENT_REFUSAL.DECISION_STALE_EVIDENCE],
    [
      { decisionAlreadyRecorded: true },
      RECRUITMENT_REFUSAL.DECISION_CONCURRENT,
    ],
    [{ reasons: [] }, RECRUITMENT_REFUSAL.DECISION_REASONS_REQUIRED],
  ];
  for (const [overrides, reason] of refusals) {
    expect(evaluateDecision(decision(overrides))).toEqual({
      ok: false,
      reason,
    });
  }
  // An appeal never replaces the original decision or its evidence digest.
  expect(
    appealRetainsOriginal({
      decisionId: 'dec-1',
      evidenceDigest: 'digest-ev-1',
    }),
  ).toEqual({
    originalRetained: true,
    decisionId: 'dec-1',
    evidenceDigest: 'digest-ev-1',
  });
});

// ------------------------------------------------- FR rows (behaviour tests)

it('FR-001: conversion creates one employment for an accepted offer and never a second one', () => {
  const created = planConversion({
    offerState: 'accepted',
    existingConversion: null,
    approverAuthorized: true,
  });
  expect(created).toEqual({ kind: 'create', creates: ['employment'] });
  expect(
    planConversion({
      offerState: 'accepted',
      existingConversion: { state: 'completed' },
      approverAuthorized: true,
    }),
  ).toEqual({ kind: 'reuse_completed' });
});

it('FR-002: conversion grants no role, session, account or payee', () => {
  expect(CONVERSION_SIDE_EFFECTS).toEqual({
    roleGrants: 0,
    sessions: 0,
    accounts: 0,
    payees: 0,
  });
  expect(
    planConversion({
      offerState: 'issued',
      existingConversion: null,
      approverAuthorized: true,
    }),
  ).toEqual({
    kind: 'refuse',
    reason: RECRUITMENT_REFUSAL.CONVERSION_NOT_ACCEPTED,
  });
});

it('FR-003: offer states are the explicit set issued, accepted, rejected, withdrawn', () => {
  expect([...OFFER_STATES]).toEqual([
    'issued',
    'accepted',
    'rejected',
    'withdrawn',
  ]);
  const rejected = transitionOffer({
    state: 'issued',
    version: 1,
    expectedVersion: 1,
    action: 'reject',
    winningIntentId: null,
    intentId: 'intent-reject-01',
  });
  expect(rejected).toMatchObject({
    ok: true,
    nextState: 'rejected',
    nextVersion: 2,
  });
});

it('FR-004: a notification failure leaves the accepted terms unchanged and never claims delivery', () => {
  const result = applyDeliveryResult(
    { state: 'accepted', version: 2, termsDigest: 'terms-d2' },
    { accepted: true, receiptId: null },
  );
  expect(result.delivery).toBe('failed');
  expect(result.offer.termsDigest).toBe('terms-d2');
  expect(
    applyDeliveryResult(
      { state: 'accepted', version: 2, termsDigest: 'terms-d2' },
      { accepted: true, receiptId: 'rcpt-1' },
    ).delivery,
  ).toBe('delivered');
});

it('FR-005: an interview scorecard carries only the approved criterion version', () => {
  const ok = evaluateAssessment({
    criterionVersion: 9,
    approvedCriterionVersion: 9,
    scores: { lesson: 4 },
    notes: 'Clear explanation',
    accommodationNote: null,
  });
  expect(ok.scorecard?.criterion_version).toBe(9);
  expect(
    evaluateAssessment({
      criterionVersion: 8,
      approvedCriterionVersion: 9,
      scores: {},
      notes: null,
      accommodationNote: null,
    }).ok,
  ).toBe(false);
});

it('FR-006: a reference or background check needs a basis, a verified source, relevance and no open dispute', () => {
  expect(
    checkUsableForDecision({
      basis: 'legal_basis',
      verifiedSource: true,
      relevanceRecorded: true,
      disputeState: 'none',
    }),
  ).toEqual({ ok: true });
  expect(
    checkUsableForDecision({
      basis: null,
      verifiedSource: true,
      relevanceRecorded: true,
      disputeState: 'none',
    }).ok,
  ).toBe(false);
  expect(
    checkUsableForDecision({
      basis: 'consent',
      verifiedSource: false,
      relevanceRecorded: true,
      disputeState: 'none',
    }).ok,
  ).toBe(false);
  expect(
    checkUsableForDecision({
      basis: 'consent',
      verifiedSource: true,
      relevanceRecorded: true,
      disputeState: 'upheld',
    }).ok,
  ).toBe(false);
});

it('FR-007: a requisition is complete only with every required part, valid currency and an ordered decimal range', () => {
  expect(requisitionMissingParts(COMPLETE_DRAFT)).toEqual([]);
  expect(
    requisitionMissingParts({ ...COMPLETE_DRAFT, currency: 'kes' }),
  ).toContain('currency');
  expect(
    requisitionMissingParts({
      ...COMPLETE_DRAFT,
      compensation_min: '1500',
      compensation_max: '1200',
    }),
  ).toEqual(['compensation_range']);
  expect(
    requisitionMissingParts({ ...COMPLETE_DRAFT, compensation_min: '1.5e3' }),
  ).toContain('compensation_min');
  expect(compareDecimalStrings('10.10', '10.1')).toBe(0);
  expect(compareDecimalStrings('9.9999', '10')).toBe(-1);
});

it('FR-008: publication is refused for an actor without the publish capability and is attributable to the actor scope', () => {
  expect(
    evaluatePublication(publication({ actorHasPublishCapability: false })),
  ).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.REQUISITION_NOT_AUTHORIZED,
  });
  expect(evaluatePublication(publication())).toEqual({ ok: true });
});

it('FR-009: an edit invalidates stale review and publication refuses a stale draft or policy', () => {
  expect(reviewRemainsValid(3, 3)).toBe(true);
  expect(reviewRemainsValid(3, 4)).toBe(false);
  expect(evaluatePublication(publication({ reviewedVersion: 2 }))).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.REQUISITION_STALE,
  });
  expect(
    evaluatePublication(publication({ actorOrganizationId: 'school-b' })),
  ).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.REQUISITION_SCOPE,
  });
});

it('FR-010: supersession keeps the prior version and submits, decides and dispatches nothing', () => {
  expect(supersedeRequisition({ version: 1, status: 'draft' })).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.REQUISITION_NOT_PUBLISHED,
  });
  expect(
    supersedeRequisition({ version: 1, status: 'published' }),
  ).toMatchObject({ ok: true, nextVersion: 2 });
  expect(
    Object.values(SUPERSESSION_SIDE_EFFECTS).every((v) => v === false),
  ).toBe(true);
});

it('FR-011: unknown, protected and proxy application fields are rejected and never accepted', () => {
  const screen = screenApplicationFields({
    full_name: 'B. Applicant',
    marital_status: 'married',
    shoe_size: 42,
  });
  expect(screen.verdict.ok).toBe(false);
  expect(screen.accepted).toEqual({ full_name: 'B. Applicant' });
  expect(screen.rejected).toEqual(['marital_status', 'shoe_size']);
});

it('FR-012: a replayed intent resolves to one application identity and never merges people by contact', () => {
  const prior = [
    { intentId: 'intent-x', digest: 'dx', applicationId: 'app-x' },
  ];
  expect(
    decideSubmission({
      intentId: 'intent-x',
      digest: 'dx',
      prior,
      contactMatchCount: 2,
    }),
  ).toEqual({
    kind: 'replay',
    applicationId: 'app-x',
  });
  expect(
    decideSubmission({
      intentId: 'intent-y',
      digest: 'dy',
      prior,
      contactMatchCount: 1,
    }),
  ).toEqual({
    kind: 'create',
    duplicateReviewFlag: true,
  });
  expect(fileReferenceUsable({ authorized: false, status: 'usable' }).ok).toBe(
    false,
  );
});

it('FR-013: a file reference is usable only when authorized and usable; a correction appends a version', () => {
  expect(fileReferenceUsable({ authorized: true, status: 'usable' })).toEqual({
    ok: true,
  });
  expect(
    fileReferenceUsable({ authorized: true, status: 'quarantined' }),
  ).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.APPLICATION_FILE_NOT_USABLE,
  });
  expect(appendCorrectionVersion({ version: 2 })).toEqual({
    version: 3,
    parentVersion: 2,
  });
});

it('FR-014: submission creates no learner admission, account, employee, offer, payee, role or message', () => {
  expect(SUBMISSION_SIDE_EFFECTS).toEqual({
    learnerAdmissions: 0,
    accounts: 0,
    employees: 0,
    offers: 0,
    payees: 0,
    roleGrants: 0,
    messages: 0,
  });
});

it('FR-015: screening reports factual completeness only and never returns a decision', () => {
  const result = screenApplicationCompleteness(['full_name', 'contact_email'], {
    full_name: 'C. Applicant',
    contact_email: '',
  });
  expect(result.missing).toEqual(['contact_email']);
  expect(result.decision).toBeNull();
  expect(Object.keys(result)).toEqual(['missing', 'decision']);
});

it('FR-016: only an authorized, conflict-checked human records a decision with source-linked reasons', () => {
  expect(evaluateDecision(decision())).toEqual({ ok: true });
  expect(
    evaluateDecision(decision({ actorHasDecideCapability: false })),
  ).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.DECISION_NOT_AUTHORIZED,
  });
  expect(evaluateDecision(decision({ actorConflicted: true }))).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.DECISION_REVIEWER_CONFLICTED,
  });
  expect(evaluateDecision(decision({ reasons: [] }))).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.DECISION_REASONS_REQUIRED,
  });
});

it('FR-017: stale evidence or criteria and a concurrent decision refuse without overwriting', () => {
  const stale: DecisionFacts = decision({ evidenceDigest: 'digest-old' });
  expect(evaluateDecision(stale)).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.DECISION_STALE_EVIDENCE,
  });
  expect(evaluateDecision(decision({ currentCriteriaVersion: 5 }))).toEqual({
    ok: false,
    reason: RECRUITMENT_REFUSAL.DECISION_STALE_EVIDENCE,
  });
  expect(evaluateDecision(decision({ decisionAlreadyRecorded: true }))).toEqual(
    {
      ok: false,
      reason: RECRUITMENT_REFUSAL.DECISION_CONCURRENT,
    },
  );
});

it('FR-018: an appeal or correction retains the original decision and its evidence digest', () => {
  expect(
    appealRetainsOriginal({
      decisionId: 'dec-1',
      evidenceDigest: 'digest-ev-1',
    }),
  ).toEqual({
    originalRetained: true,
    decisionId: 'dec-1',
    evidenceDigest: 'digest-ev-1',
  });
});
