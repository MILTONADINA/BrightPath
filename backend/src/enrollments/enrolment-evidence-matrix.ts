// Row FR-023 (BP-ENROLMENT-CREATE-001): every atomic enrolment case carries an
// explicit applicability and an explicit evidence status. No case is a blanket
// "not applicable", and an evidenced case must name the source file that
// enforces it. Cases without a verified enforcement point stay OPEN.

export type EnrolmentCaseApplicability = 'APPLIES' | 'DOES_NOT_APPLY_IN_V1';

export type EnrolmentCaseEvidence =
  | { status: 'EVIDENCED'; ref: string; note: string }
  | { status: 'OPEN'; note: string };

export interface EnrolmentEvidenceRow {
  readonly case:
    | 'DUPLICATE_CONTACTS'
    | 'CONFLICTED_REVIEWER'
    | 'REVOKED_RELATION'
    | 'CAPACITY_RACE'
    | 'AMBIGUOUS_PAYMENT'
    | 'INTERRUPTED_TRANSFER_BATCH'
    | 'TERTIARY_ADMISSION_REUSE';
  readonly applicability: EnrolmentCaseApplicability;
  readonly applicabilityReason: string;
  readonly evidence: EnrolmentCaseEvidence;
}

export const ENROLMENT_EVIDENCE_MATRIX: readonly EnrolmentEvidenceRow[] = [
  {
    case: 'DUPLICATE_CONTACTS',
    applicability: 'APPLIES',
    applicabilityReason:
      'Enrolment creates a learner and guardian links from submitted contacts.',
    evidence: {
      status: 'OPEN',
      note: 'No duplicate-contact refusal is verified for the enrolment create path.',
    },
  },
  {
    case: 'CONFLICTED_REVIEWER',
    applicability: 'APPLIES',
    applicabilityReason:
      'A reviewer with a recorded conflict must not complete the create decision.',
    evidence: {
      status: 'OPEN',
      note: 'No conflicted-reviewer check is verified on the enrolment create path.',
    },
  },
  {
    case: 'REVOKED_RELATION',
    applicability: 'APPLIES',
    applicabilityReason:
      'A guardian relation revoked before create must not be linked by the enrolment.',
    evidence: {
      status: 'OPEN',
      note: 'Revoked-relation handling on create is not verified.',
    },
  },
  {
    case: 'CAPACITY_RACE',
    applicability: 'APPLIES',
    applicabilityReason:
      'The last seat of a cohort can be taken by two concurrent enrolments.',
    evidence: {
      status: 'EVIDENCED',
      ref: 'src/enrollments/enrollment-capacity-guard.ts',
      note: 'Serializable capacity check in the membership create path.',
    },
  },
  {
    case: 'AMBIGUOUS_PAYMENT',
    applicability: 'DOES_NOT_APPLY_IN_V1',
    applicabilityReason:
      'Enrolment emits no invoice or payment (FR-022); payment ambiguity arises only in finance flows.',
    evidence: {
      status: 'OPEN',
      note: 'Non-applicability is recorded; the no-invoice side effect is not yet asserted by a test.',
    },
  },
  {
    case: 'INTERRUPTED_TRANSFER_BATCH',
    applicability: 'APPLIES',
    applicabilityReason:
      'A bulk or interrupted transfer batch can leave a partial enrolment set.',
    evidence: {
      status: 'OPEN',
      note: 'Batch interruption handling for enrolment is not verified.',
    },
  },
  {
    case: 'TERTIARY_ADMISSION_REUSE',
    applicability: 'APPLIES',
    applicabilityReason:
      'Reusing school admission endpoints for a tertiary application must not skip requirements.',
    evidence: {
      status: 'OPEN',
      note: 'Inquiry, equivalency and waitlist requirements remain open; no tertiary path exists.',
    },
  },
];

export const TERTIARY_OPEN_REQUIREMENTS = [
  'inquiry',
  'equivalency',
  'waitlist',
] as const;
