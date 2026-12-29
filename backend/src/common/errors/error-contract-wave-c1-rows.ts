/**
 * BP-ERROR-CONTRACT-001: refusal codes of features 45, 47, 49, 91 and 92
 * (wave c1). Each keeps the recovery binding it had while unregistered (never
 * retry, read status, unavailable) and gets its own message key. Only the
 * invite-an-approver prompt keys are admitted as details.
 *
 * The alumni policy codes are emitted in SCREAMING_SNAKE form; they bind to a
 * namespaced entry through the aliases below. The emitted code is not renamed.
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

const POLICY_PROMPT = ['prompt', 'family', 'organizationId'];
const EVIDENCE_PROMPT = ['action', 'approver_family', 'school_id'];

const row = (
  code: ErrorCode,
  details: readonly string[] = [],
): ErrorRegistryEntry =>
  Object.freeze({
    code,
    status: ERROR_STATUS_MAP[code],
    meaning: `${code} (governed lifecycle refusal)`,
    message_key: `error.${code.toLowerCase()}`,
    details: Object.freeze([...details]),
    retryability: 'never',
    reconciliation: 'read_status_by_intent',
    client_transition: 'unavailable',
    disclosure: 'opaque',
  });

/** Emitted legacy code and the namespaced entry it binds to. */
const POLICY_CODES: readonly [string, ErrorCode, (readonly string[])?][] = [
  [
    'ALUMNI_COST_APPROVAL_NOT_CURRENT',
    ErrorCode.ALUMNI_COST_APPROVAL_NOT_CURRENT,
  ],
  [
    'ALUMNI_DIRECTORY_POLICY_LEGACY_RECONCILIATION_REQUIRED',
    ErrorCode.ALUMNI_DIRECTORY_POLICY_LEGACY_RECONCILIATION_REQUIRED,
  ],
  [
    'ALUMNI_FEEDBACK_AUDIENCE_REQUIRED',
    ErrorCode.ALUMNI_FEEDBACK_AUDIENCE_REQUIRED,
  ],
  ['ALUMNI_FEEDBACK_GRANT_MISSING', ErrorCode.ALUMNI_FEEDBACK_GRANT_MISSING],
  [
    'ALUMNI_FEEDBACK_LEGACY_RECONCILIATION_REQUIRED',
    ErrorCode.ALUMNI_FEEDBACK_LEGACY_RECONCILIATION_REQUIRED,
  ],
  [
    'ALUMNI_FEEDBACK_REGRANT_NOT_AVAILABLE',
    ErrorCode.ALUMNI_FEEDBACK_REGRANT_NOT_AVAILABLE,
  ],
  [
    'ALUMNI_POLICY_EVIDENCE_REQUIRED',
    ErrorCode.ALUMNI_POLICY_EVIDENCE_REQUIRED,
  ],
  [
    'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
    ErrorCode.ALUMNI_POLICY_NAMED_APPROVER_REQUIRED,
    POLICY_PROMPT,
  ],
  [
    'ALUMNI_POLICY_PREPARER_REQUIRED',
    ErrorCode.ALUMNI_POLICY_PREPARER_REQUIRED,
  ],
  [
    'ALUMNI_POLICY_SCHOOL_NOT_GRANTED',
    ErrorCode.ALUMNI_POLICY_SCHOOL_NOT_GRANTED,
  ],
  [
    'ALUMNI_POLICY_SELF_APPROVAL',
    ErrorCode.ALUMNI_POLICY_SELF_APPROVAL,
    POLICY_PROMPT,
  ],
  ['ALUMNI_POLICY_TIMEZONE_INVALID', ErrorCode.ALUMNI_POLICY_TIMEZONE_INVALID],
  ['ALUMNI_POLICY_VALUES_INVALID', ErrorCode.ALUMNI_POLICY_VALUES_INVALID],
  ['ALUMNI_POLICY_VERSION_CONFLICT', ErrorCode.ALUMNI_POLICY_VERSION_CONFLICT],
  ['ALUMNI_POLICY_VERSION_INVALID', ErrorCode.ALUMNI_POLICY_VERSION_INVALID],
  ['ALUMNI_POLICY_WINDOW_INVALID', ErrorCode.ALUMNI_POLICY_WINDOW_INVALID],
  ['ALUMNI_POLICY_WINDOW_STALE', ErrorCode.ALUMNI_POLICY_WINDOW_STALE],
  ['ALUMNI_QUIET_HOURS_EXPIRED', ErrorCode.ALUMNI_QUIET_HOURS_EXPIRED],
  [
    'ALUMNI_QUIET_HOURS_NOT_PUBLISHED',
    ErrorCode.ALUMNI_QUIET_HOURS_NOT_PUBLISHED,
  ],
];

export const WAVE_C1_ERROR_ROWS: readonly ErrorRegistryEntry[] = Object.freeze([
  row(ErrorCode.COMPETENCY_INVALIDATION_REVIEW_EVIDENCE_REQUIRED),
  row(ErrorCode.COMPETENCY_INVALIDATION_SOURCE_REQUIRED),
  row(ErrorCode.COMPETENCY_INVALIDATION_WINDOW_UNSUPPORTED),
  row(ErrorCode.COMPETENCY_QUALIFICATION_SOURCE_REQUIRED),
  row(ErrorCode.COMPETENCY_QUALIFICATION_SUBJECT_REFUSED),
  row(ErrorCode.COMPETENCY_RULE_AUTHOR_MISMATCH),
  row(ErrorCode.COMPETENCY_RULE_HISTORY_QUERY_INVALID),
  row(ErrorCode.COMPETENCY_RULE_NOT_EFFECTIVE),
  row(ErrorCode.COMPETENCY_RULE_SOURCE_REQUIRED),
  row(ErrorCode.PLACEMENT_RECORD_PARTNER_MISMATCH),
  row(ErrorCode.PLACEMENT_RECORD_SOURCE_REQUIRED),
  row(ErrorCode.PLACEMENT_RECORD_SUBJECT_REFUSED),
  row(ErrorCode.PRODUCER_NAMED_APPROVER_REQUIRED),
  row(ErrorCode.PRODUCER_PROVENANCE_REQUIRED),
  row(ErrorCode.PRODUCER_REVIEW_PROVENANCE_REQUIRED),
  row(ErrorCode.PRODUCER_REVIEW_QUERY_INVALID),
  row(ErrorCode.PRODUCER_SELF_APPROVAL_REFUSED),
  row(ErrorCode.PRODUCER_SUBMISSION_AUTHOR_MISMATCH),
  row(ErrorCode.PRODUCER_SUBMISSION_INVALID),
  row(ErrorCode.PRODUCER_VERSION_CONFLICT),
  row(ErrorCode.ALUMNI_EVIDENCE_DEFINITION_REQUIRED),
  row(ErrorCode.ALUMNI_EVIDENCE_JOURNEY_REQUIRED),
  row(ErrorCode.ALUMNI_EVIDENCE_NAMED_APPROVER_REQUIRED, EVIDENCE_PROMPT),
  row(ErrorCode.ALUMNI_EVIDENCE_NOT_IN_FORCE),
  row(ErrorCode.ALUMNI_EVIDENCE_POLICY_REQUIRED),
  row(ErrorCode.ALUMNI_EVIDENCE_PRECISION_REFUSED),
  row(ErrorCode.ALUMNI_EVIDENCE_PROJECTION_INVALID),
  row(ErrorCode.ALUMNI_EVIDENCE_RELEASE_DISABLED),
  row(ErrorCode.ALUMNI_EVIDENCE_REPLAY_CONFLICT),
  row(ErrorCode.ALUMNI_EVIDENCE_RETRY_SAME_RECEIPT),
  row(ErrorCode.ALUMNI_EVIDENCE_SELF_APPROVAL_REFUSED, EVIDENCE_PROMPT),
  row(ErrorCode.ALUMNI_EVIDENCE_SOURCE_CHANGED),
  row(ErrorCode.ALUMNI_EVIDENCE_SOURCE_INVALID),
  row(ErrorCode.ALUMNI_EVIDENCE_STALE_SNAPSHOT),
  row(ErrorCode.ALUMNI_EVIDENCE_TOO_MANY_SUBJECTS),
  row(ErrorCode.ALUMNI_EVIDENCE_UNAVAILABLE),
  row(ErrorCode.ALUMNI_EVIDENCE_VERSION_CONFLICT),
  row(ErrorCode.ALUMNI_WIRE_PREREQUISITE_INVALID),
  ...POLICY_CODES.map(([, code, details]) => row(code, details)),
]);

export const WAVE_C1_LEGACY_ALIASES: Readonly<Record<string, string>> =
  Object.freeze(
    Object.fromEntries(POLICY_CODES.map(([legacy, code]) => [legacy, code])),
  );
