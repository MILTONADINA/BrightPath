/**
 * BP-ERROR-CONTRACT-001 rows of the school lifecycle wave: learner records
 * (feature 03), governed school records (feature 62), the practice catalogue
 * (feature 87) and school-named approvers (feature 30). All are refusals made
 * before any effect.
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

type Kind = 'refused' | 'missing' | 'conflict' | 'intent' | 'closed';

const BINDING: Readonly<
  Record<
    Kind,
    Pick<
      ErrorRegistryEntry,
      'retryability' | 'reconciliation' | 'client_transition' | 'disclosure'
    >
  >
> = {
  refused: {
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'opaque',
  },
  missing: {
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'non_disclosing',
  },
  conflict: {
    retryability: 'after_user_action',
    reconciliation: 'resolve_conflict',
    client_transition: 'review_conflict',
    disclosure: 'safe_fields_only',
  },
  intent: {
    retryability: 'never',
    reconciliation: 'read_status_by_intent',
    client_transition: 'check_result',
    disclosure: 'opaque',
  },
  closed: {
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'not_available_for_school',
    disclosure: 'opaque',
  },
};

function row(
  code: ErrorCode,
  kind: Kind,
  details: readonly string[] = [],
): ErrorRegistryEntry {
  return Object.freeze({
    code,
    status: ERROR_STATUS_MAP[code],
    meaning: `${code} (refused before any effect)`,
    message_key: `error.${code.toLowerCase()}`,
    details: Object.freeze([...details]),
    ...BINDING[kind],
  });
}

const E = ErrorCode;
/** The flat tokens the approver grant sends, each with its registered code. */
const APPROVER: ReadonlyArray<readonly [string, ErrorCode, Kind]> = [
  ['FAMILY_UNKNOWN', E.APPROVER_NOMINATION_FAMILY_UNKNOWN, 'refused'],
  ['NOT_NAMED', E.APPROVER_NOMINATION_NOT_NAMED, 'refused'],
  ['NOT_NAMED_YET', E.APPROVER_NOMINATION_NOT_NAMED_YET, 'refused'],
  ['OWN_WORK', E.APPROVER_NOMINATION_OWN_WORK, 'refused'],
  ['WORK_AUTHOR_UNKNOWN', E.APPROVER_NOMINATION_WORK_AUTHOR_UNKNOWN, 'refused'],
  ['SELF_NAMING', E.APPROVER_NOMINATION_SELF_NAMING, 'refused'],
  ['ISSUER_REQUIRED', E.APPROVER_NOMINATION_ISSUER_REQUIRED, 'refused'],
  ['PERSON_UNAVAILABLE', E.APPROVER_NOMINATION_PERSON_UNAVAILABLE, 'refused'],
  [
    'PERSON_NOT_IN_SCHOOL',
    E.APPROVER_NOMINATION_PERSON_NOT_IN_SCHOOL,
    'refused',
  ],
  ['GRANT_NOT_FOUND', E.APPROVER_NOMINATION_GRANT_NOT_FOUND, 'missing'],
  ['ALREADY_NAMED', E.APPROVER_NOMINATION_ALREADY_NAMED, 'conflict'],
  ['INTENT_CONFLICT', E.APPROVER_NOMINATION_INTENT_CONFLICT, 'intent'],
  ['ALREADY_REVOKED', E.APPROVER_NOMINATION_ALREADY_REVOKED, 'conflict'],
  [
    'CORRECTION_SUBJECT_MISMATCH',
    E.APPROVER_NOMINATION_CORRECTION_SUBJECT_MISMATCH,
    'conflict',
  ],
  ['LOOKUP_INCOMPLETE', E.APPROVER_NOMINATION_LOOKUP_INCOMPLETE, 'refused'],
  ['REASON_REQUIRED', E.APPROVER_NOMINATION_REASON_REQUIRED, 'conflict'],
  ['ENDING_INCOMPLETE', E.APPROVER_NOMINATION_ENDING_INCOMPLETE, 'refused'],
  [
    'ISOLATION_UNSUPPORTED',
    E.APPROVER_NOMINATION_ISOLATION_UNSUPPORTED,
    'refused',
  ],
  ['TRANSACTION_INVALID', E.APPROVER_NOMINATION_TRANSACTION_INVALID, 'refused'],
  ['CLOCK_UNAVAILABLE', E.APPROVER_NOMINATION_CLOCK_UNAVAILABLE, 'refused'],
  ['WINDOW_INVALID', E.APPROVER_NOMINATION_WINDOW_INVALID, 'conflict'],
  ['BACKDATE_REFUSED', E.APPROVER_NOMINATION_BACKDATE_REFUSED, 'conflict'],
  ['GRANT_INVALID', E.APPROVER_NOMINATION_GRANT_INVALID, 'refused'],
  ['SCOPE_INVALID', E.APPROVER_NOMINATION_SCOPE_INVALID, 'refused'],
];

export const WAVE_A1_LEGACY_ALIASES: Readonly<Record<string, string>> =
  Object.freeze(
    Object.fromEntries(
      APPROVER.map(([token, code]) => [`APPROVER_${token}`, code]),
    ),
  );

export const WAVE_A1_ERROR_ROWS: readonly ErrorRegistryEntry[] = Object.freeze([
  row(E.LEARNER_RECORD_AUTHORITY_NOT_GRANTED, 'refused'),
  row(E.LEARNER_RECORD_APPROVER_NOT_NAMED, 'refused', ['next_step']),
  row(E.LEARNER_RECORD_PUBLISH_SELF, 'refused', ['next_step']),
  row(E.LEARNER_RECORD_VERSION_STALE, 'conflict'),
  row(E.LEARNER_RECORD_VERSION_ALREADY_PUBLISHED, 'conflict'),
  row(E.LEARNER_RECORD_VERSION_NOTHING_TO_REVOKE, 'conflict'),
  row(E.LEARNER_RECORD_INTENT_CONFLICT, 'intent'),
  row(E.SCHOOL_RECORD_DRAFT_NOT_ALLOWED, 'refused'),
  row(E.SCHOOL_RECORD_READ_NOT_ALLOWED, 'refused'),
  row(E.SCHOOL_RECORD_NOT_SCHOOL_STAFF, 'refused'),
  row(E.SCHOOL_RECORD_APPROVER_NOT_NAMED, 'refused', ['prompt']),
  row(E.SCHOOL_RECORD_SELF_PUBLISH, 'refused'),
  row(E.SCHOOL_RECORD_SELF_ASSIGNMENT, 'refused'),
  row(E.SCHOOL_RECORD_NOT_FOUND, 'missing'),
  row(E.SCHOOL_RECORD_INTENT_REUSED, 'intent'),
  row(E.SCHOOL_RECORD_EXISTING_ROW_UNRECONCILED, 'conflict'),
  row(E.SCHOOL_RECORD_ALREADY_PUBLISHED, 'conflict'),
  row(E.SCHOOL_RECORD_STALE_VERSION, 'conflict'),
  row(E.SCHOOL_RECORD_VERSION_CONFLICT, 'conflict'),
  row(E.EXAMS_PRACTICE_CATALOGUE_NOT_AVAILABLE, 'closed'),
  ...APPROVER.map(([, code, kind]) => row(code, kind)),
]);
