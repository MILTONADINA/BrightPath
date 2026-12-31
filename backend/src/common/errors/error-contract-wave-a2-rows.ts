/**
 * BP-ERROR-CONTRACT-001 rows of wiring wave a2: the refusals of the locale
 * record lifecycles (feature 24 LC-001..LC-006), the participation definition
 * ceremony (feature 63 FR-013..FR-018) and the academic-structure records
 * (feature 02 STRUCT-SUBJ / STRUCT-PROG / STRUCT-TERM).
 *
 * Namespaced codes are rows. SCREAMING_SNAKE codes cannot be rows (feature 53
 * owns their final names), so they are bound to the registered entry of the
 * same product state without renaming what is emitted. The four 422 ones bind
 * to VALIDATION.UNPROCESSABLE: the same client action as VALIDATION.FAILED
 * (correct the input), documented with the 422 that is sent.
 */
import { ErrorCode } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

type Binding = Pick<
  ErrorRegistryEntry,
  'retryability' | 'reconciliation' | 'client_transition' | 'disclosure'
>;

const REFUSED: Binding = {
  retryability: 'never',
  reconciliation: 'read_status_by_intent',
  client_transition: 'unavailable',
  disclosure: 'opaque',
};
const NOT_FOUND: Binding = {
  retryability: 'never',
  reconciliation: 'none',
  client_transition: 'unavailable',
  disclosure: 'non_disclosing',
};
const STALE: Binding = {
  retryability: 'after_user_action',
  reconciliation: 'resolve_conflict',
  client_transition: 'review_conflict',
  disclosure: 'safe_fields_only',
};
const INVALID: Binding = {
  retryability: 'after_user_action',
  reconciliation: 'none',
  client_transition: 'show_field_errors',
  disclosure: 'safe_fields_only',
};

function row(
  code: string,
  status: number,
  binding: Binding,
  details: readonly string[] = [],
): ErrorRegistryEntry {
  return Object.freeze({
    code,
    status,
    meaning: `${code} (wiring wave a2)`,
    message_key: `error.${code.toLowerCase()}`,
    details: Object.freeze([...details]),
    ...binding,
  });
}

const PROMPT = ['next_step'];

export const WAVE_A2_ERROR_ROWS: readonly ErrorRegistryEntry[] = Object.freeze([
  row('LOCALE.APPROVER.NOT_NAMED', 403, REFUSED, PROMPT),
  row('LOCALE.APPROVER.SELF', 403, REFUSED, PROMPT),
  row('LOCALE.HOLD.LIFT_BY_PLACER', 403, REFUSED),
  row('LOCALE.HOLD.SELF_SUBJECT', 403, REFUSED),
  row('LOCALE.CONTROL.NOT_AUTHORIZED', 403, REFUSED),
  row('LOCALE.CONTROL.SAME_OPERATOR', 403, REFUSED),
  row('LOCALE.HOLD.ACTIVE', 409, REFUSED),
  row('LOCALE.HOLD.NOT_ACTIVE', 409, STALE),
  row('LOCALE.LIFECYCLE.ALREADY_PUBLISHED', 409, STALE),
  row('LOCALE.LIFECYCLE.STALE_BASE', 409, STALE),
  row('LOCALE.LIFECYCLE.VERSION_EXISTS', 409, STALE),
  row('LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER', 422, INVALID),
  row('INDICATOR.DEFINITION.APPROVER_REQUIRED', 403, REFUSED),
  row('INDICATOR.DEFINITION.APPROVER_NOT_NAMED', 403, REFUSED),
  row('INDICATOR.DEFINITION.SELF_APPROVAL', 403, REFUSED),
  row('INDICATOR.DEFINITION.SCHOOL_NOT_FOUND', 404, NOT_FOUND),
  row('INDICATOR.DEFINITION.NOT_FOUND', 404, NOT_FOUND),
  row('INDICATOR.DEFINITION.CONFLICT', 409, STALE),
  row('INDICATOR.DEFINITION.INVALID', 400, INVALID),
  row('INDICATOR.DEFINITION.LATER_EVALUATIONS_ONLY', 422, INVALID),
  row('VALIDATION.UNPROCESSABLE', 422, INVALID),
]);

const bind = (target: string, codes: readonly string[]) =>
  codes.map((code) => [code, target] as const);
const programme = (...suffixes: string[]) =>
  suffixes.map((suffix) => `ACADEMIC_PROGRAMME_${suffix}`);
const subject = (...suffixes: string[]) =>
  suffixes.map((suffix) => `SUBJECT_CATALOGUE_${suffix}`);

export const WAVE_A2_LEGACY_ALIASES: Readonly<Record<string, string>> =
  Object.freeze(
    Object.fromEntries([
      ...bind(ErrorCode.OPERATION_NOT_PERMITTED, [
        ...programme('SELF_PUBLISH_REFUSED', 'APPROVER_REQUIRED'),
        ...subject('SELF_PUBLISH_REFUSED', 'APPROVER_REQUIRED'),
        'APPROVER_FAMILY_UNKNOWN',
        'APPROVER_ISSUER_REQUIRED',
        'APPROVER_GRANT_NOT_FOUND',
        'APPROVER_SELF_NAMING',
        'APPROVER_PERSON_UNAVAILABLE',
        'APPROVER_PERSON_NOT_IN_SCHOOL',
        'APPROVER_NOT_NAMED',
        'APPROVER_NOT_NAMED_YET',
        'APPROVER_WORK_AUTHOR_UNKNOWN',
        'APPROVER_OWN_WORK',
      ]),
      ...bind(ErrorCode.RESOURCE_NOT_FOUND, [
        ...programme('NOT_FOUND', 'DEPARTMENT_NOT_FOUND', 'DRAFT_NOT_FOUND'),
        ...subject('SCHOOL_NOT_FOUND', 'DRAFT_NOT_FOUND'),
      ]),
      ...bind(ErrorCode.SYNC_CONFLICT, [
        ...programme(
          'IDENTITY_CHANGE_REFUSED',
          'CODE_TAKEN',
          'STALE_BASE',
          'ALREADY_PUBLISHED',
          'CHANGED_CONCURRENTLY',
        ),
        ...subject('STALE_BASE', 'ALREADY_PUBLISHED', 'CHANGED_CONCURRENTLY'),
        'ENROLMENT_ALREADY_ACTIVE',
        'APPROVER_ALREADY_NAMED',
        'APPROVER_ALREADY_REVOKED',
        'APPROVER_CORRECTION_SUBJECT_MISMATCH',
      ]),
      ...bind(ErrorCode.IDEMPOTENCY_KEY_REUSED, [
        ...programme('KEY_REUSED'),
        ...subject('KEY_REUSED'),
        'APPROVER_INTENT_CONFLICT',
      ]),
      ...bind('VALIDATION.UNPROCESSABLE', [
        ...programme(
          'FIRST_VERSION_NOT_EFFECTIVE',
          'NOT_PUBLISHED',
          'NOT_OFFERED',
        ),
        ...subject('SUBJECT_UNKNOWN'),
      ]),
    ]),
  );
