/**
 * Clinical error classification (Feature 07).
 *
 * The client tells outcomes apart by the canonical envelope `error.code`, never
 * by HTTP status (features/README.md cross-spec conventions). A response with
 * no envelope at all after a mutation was sent is "not confirmed": the effect
 * may or may not have committed, so the only safe action is a retry that
 * replays the same intent.
 *
 * Visible copy comes from the feature 07 message catalogue; the code appears
 * only as a support reference.
 */

import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export type ClinicalErrorKind =
  | 'not_available'
  | 'denied'
  | 'not_found'
  | 'wrong_learner'
  | 'order_version_stale'
  | 'check_missing'
  | 'duplicate_dose'
  | 'administration_policy_missing'
  | 'consent_missing'
  | 'safety_input_missing'
  | 'version_conflict'
  | 'validation'
  | 'rate_limited'
  | 'not_confirmed'
  | 'unprocessable'
  | 'unknown';

export interface ClinicalError {
  kind: ClinicalErrorKind;
  /** Stable server code, or a client sentinel; never shown as the message. */
  code: string;
  /** Registered user-facing copy. */
  message: string;
  /** Server-provided check codes for CHECK_MISSING (codes only, no content). */
  missingCheckCodes: string[];
}

/** Codes registered or named by feature 07 and the shared release contract. */
const CODE_KINDS: Readonly<Record<string, ClinicalErrorKind>> = {
  // Release admission (today 503 RELEASE_AUTHORITY_UNAVAILABLE; target 404
  // RELEASE.OPERATION.DISABLED; RELEASE.AUTHORITY.UNAVAILABLE per O-53-4).
  RELEASE_AUTHORITY_UNAVAILABLE: 'not_available',
  'RELEASE.OPERATION.DISABLED': 'not_available',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'not_available',
  // Authorization. Clinical capability absence is a denial, whatever the role.
  FORBIDDEN: 'denied',
  'OPERATION.NOT_PERMITTED': 'denied',
  UNAUTHORIZED: 'denied',
  // Identical body for wrong tenant / leaf / unknown id (INV-AUTHZ-025).
  NOT_FOUND: 'not_found',
  'RESOURCE.NOT_FOUND': 'not_found',
  // Administration refusals (backend/src/common/errors/error-codes.ts).
  'CLINICAL.WRONG_LEARNER': 'wrong_learner',
  'CLINICAL.ORDER_VERSION.STALE': 'order_version_stale',
  'CLINICAL.CHECK.MISSING': 'check_missing',
  'CLINICAL.DUPLICATE_DOSE': 'duplicate_dose',
  'CLINICAL.ADMINISTRATION_POLICY.MISSING': 'administration_policy_missing',
  'CLINICAL.CONSENT_POLICY.MISSING': 'consent_missing',
  // Spec working label for the order safety-input refusal (feature 53 will
  // register the dotted form; both are accepted until then).
  SAFETY_INPUT_MISSING: 'safety_input_missing',
  'CLINICAL.SAFETY_INPUT.MISSING': 'safety_input_missing',
  // Encounter correction against a stale base. The backend raises a generic
  // ConflictException today (code CONFLICT); a typed code is requested in the
  // integrator wiring notes and is accepted here too.
  CONFLICT: 'version_conflict',
  'CLINICAL.ENCOUNTER.BASE_VERSION_STALE': 'version_conflict',
  'VALIDATION.FAILED': 'validation',
  BAD_REQUEST: 'validation',
  TOO_MANY_REQUESTS: 'rate_limited',
  UNPROCESSABLE_ENTITY: 'unprocessable',
};

/** Registered copy (feature 07, UX Content table) plus neutral fallbacks. */
export const CLINICAL_ERROR_COPY: Readonly<Record<ClinicalErrorKind, string>> = {
  not_available: 'This is not available in this release.',
  denied: 'You do not have clinical access for this. Ask your clinical lead if you need it.',
  not_found: 'This record could not be found, or you do not have access to it.',
  wrong_learner: "This doesn't match the learner on the order. Check the name and try again.",
  order_version_stale:
    'The order changed since you opened it. Open the current order and check it before recording.',
  check_missing: "A required safety check isn't complete. Finish it before recording this dose.",
  duplicate_dose:
    'A dose for this order was already recorded in this period. It was not recorded again.',
  administration_policy_missing:
    'Your school has not set up the checks for recording a dose. Nothing was recorded.',
  consent_missing:
    'The consent needed for this record is not in place. Nothing was recorded.',
  safety_input_missing:
    'The reviewed safety input for this order is missing. Add it before recording the order.',
  version_conflict:
    'This visit changed since you opened it. Reload the current version and make your change again.',
  validation: 'Some details are missing or not valid. Check the form and try again.',
  rate_limited: 'Too many attempts in a short time. Wait a moment and try again.',
  not_confirmed:
    'Not confirmed. We could not tell whether this was saved. Retry to check; it will not be recorded twice.',
  unprocessable: 'This could not be recorded. Check the details and try again.',
  unknown: 'Something went wrong. Try again.',
};

/** Client sentinel when a sent request got no server envelope back. */
export const NOT_CONFIRMED_CODE = 'CLIENT.NOT_CONFIRMED';

interface ErrorLike {
  response?: { data?: unknown };
  request?: unknown;
  code?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Read the canonical `{ error: { code, details } }` envelope, if present. */
function readEnvelope(data: unknown): { code?: string; details?: Record<string, unknown> } {
  if (!isRecord(data)) return {};
  const nested = data.error;
  if (isRecord(nested) && typeof nested.code === 'string') {
    return {
      code: nested.code,
      details: isRecord(nested.details) ? nested.details : undefined,
    };
  }
  // A guard that throws an object body is preserved by the filter, but accept
  // a bare `{ code }` body defensively.
  if (typeof data.code === 'string') return { code: data.code };
  return {};
}

function readMissingChecks(details: Record<string, unknown> | undefined): string[] {
  const raw = details?.missing_check_codes;
  if (!Array.isArray(raw)) return [];
  return raw.filter((c): c is string => typeof c === 'string').slice(0, 20);
}

/** Classify any thrown value from the clinical API into a typed outcome. */
export function toClinicalError(error: unknown): ClinicalError {
  const err = (isRecord(error) ? error : {}) as ErrorLike;
  const response = isRecord(err.response) ? err.response : undefined;
  if (!response) {
    // A request left the client but no response arrived (timeout, offline,
    // dropped connection): the outcome is indeterminate, never "failed".
    return {
      kind: 'not_confirmed',
      code: NOT_CONFIRMED_CODE,
      message: CLINICAL_ERROR_COPY.not_confirmed,
      missingCheckCodes: [],
    };
  }
  const { code, details } = readEnvelope(response.data);
  const kind: ClinicalErrorKind = code && CODE_KINDS[code] ? CODE_KINDS[code] : 'unknown';
  return {
    kind,
    code: code ?? 'UNKNOWN',
    message: CLINICAL_ERROR_COPY[kind],
    missingCheckCodes: kind === 'check_missing' ? readMissingChecks(details) : [],
  };
}

/**
 * Classify a failed WRITE (INV-VERIFY-191): a 408 or a 5xx with no known code
 * is as unconfirmed as no answer, so the caller keeps the intent for the retry.
 */
export function toClinicalWriteError(error: unknown): ClinicalError {
  const classified = toClinicalError(error);
  if (classified.kind !== 'unknown' || !isSaveOutcomeUnknown(error)) return classified;
  return { ...classified, kind: 'not_confirmed', message: CLINICAL_ERROR_COPY.not_confirmed };
}

/** Refusals that are typed administration outcomes, shown as a banner. */
export const ADMINISTRATION_REFUSAL_KINDS: readonly ClinicalErrorKind[] = [
  'wrong_learner',
  'order_version_stale',
  'check_missing',
  'duplicate_dose',
  'administration_policy_missing',
];
