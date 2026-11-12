/**
 * FR-023 (BP-ENROLMENT-CREATE-001): per-row applicability and evidence for the
 * enrolment cases the spec names. Each case is APPLIES (with the spec test that
 * proves it), N/A (only with a decision receipt reference, never inferred from a
 * disabled feature) or OPEN (blocks activation until the owner or a later row
 * decides it). The matrix spec checks that the evidence titles exist.
 */
export type ApplicabilityCase = {
  readonly case: string;
  readonly applicability: 'APPLIES' | 'NOT_APPLICABLE' | 'OPEN';
  readonly evidence_spec?: string;
  readonly evidence_test?: string;
  readonly decision_ref?: string;
  readonly open_reason?: string;
};

export const ENROLMENT_APPLICABILITY_MATRIX: readonly ApplicabilityCase[] = [
  {
    case: 'duplicate contacts',
    applicability: 'OPEN',
    open_reason:
      'V1 holds no contact or guardian records, so no contact can duplicate. Duplicate enrolment requests are proven by intent replay under a separate row, not by this case.',
  },
  {
    case: 'conflicted reviewer',
    applicability: 'OPEN',
    open_reason:
      'No reviewer or separate approver step exists in the enrolment create path; the separation decision is open (FR-023, LB-07).',
  },
  {
    case: 'revoked relation',
    applicability: 'OPEN',
    open_reason:
      'Guardian relationships are disabled in FIRST_SCHOOL_PORTAL_V1 and no revocation path exists to test; the row stays open until a later profile decides it.',
  },
  {
    case: 'capacity race',
    applicability: 'APPLIES',
    evidence_spec: 'BP-ENROLMENT-CREATE-001.spec.ts',
    evidence_test:
      'maps a lost race on the database unique constraints to ENROLMENT_CONFLICT with no second membership',
  },
  {
    case: 'ambiguous payment',
    applicability: 'APPLIES',
    evidence_spec: 'FR-022.spec.ts',
    evidence_test: 'touches no delegate of any forbidden effect class',
  },
  {
    case: 'interrupted transfer or batch',
    applicability: 'OPEN',
    evidence_spec: '../record-boundaries/transfers/FR-035.spec.ts',
    evidence_test:
      'rolls back a transition whose audit write fails, and the retry commits it once',
    open_reason:
      'The interrupted-transfer half has evidence (a failed transition rolls back and the same intent commits once), but internal transfer is list C in FIRST_SCHOOL_PORTAL_V1 and batch onboarding (BP-LEARNER-ONBOARD-BATCH-001) is not implemented, so the case stays open.',
  },
];

/**
 * FR-023: reusing the school admission/enrolment endpoints for a tertiary
 * application does not satisfy tertiary requirements. Each stays OPEN until its
 * own exact criterion is supplied (BP-BLUEPRINT-0545-R04-AC-001); none is
 * inferred from the school path.
 */
export const ENROLMENT_TERTIARY_REUSE_OPEN: readonly ApplicabilityCase[] = [
  {
    case: 'tertiary inquiry',
    applicability: 'OPEN',
    open_reason:
      'No tertiary inquiry criterion exists; the school prerequisite path is not a tertiary inquiry.',
  },
  {
    case: 'tertiary equivalency',
    applicability: 'OPEN',
    open_reason:
      'Qualification equivalency has no specified criterion; a school prerequisite never stands in for it.',
  },
  {
    case: 'tertiary waitlist',
    applicability: 'OPEN',
    open_reason:
      'No waitlist exists until the institution supplies one (LB-07-VALUES: create is refused, not defaulted).',
  },
];
