// Error discrimination for the Alumni Jobs screens (feature 47). Clients
// discriminate by `code`, never by HTTP status (spec "Cross-spec API
// conventions"). The canonical envelope is { error: { code } }; a raw Nest
// exception body with a top-level `code` is read as a fallback.

import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export type AlumniJobsErrorKind =
  | 'absent'
  | 'offline'
  | 'indeterminate'
  | 'conflict'
  | 'self_moderation'
  | 'poster_unverified'
  | 'destination_invalid'
  | 'expiry_invalid'
  | 'not_found'
  | 'claim_refused'
  | 'application_unsupported'
  | 'unsolicited_contact'
  | 'forbidden'
  | 'validation'
  | 'rate_limited'
  | 'error';

export interface AlumniJobsError {
  kind: AlumniJobsErrorKind;
  code: string | null;
  message: string;
  reason?: string;
}

const CODE_KIND: Record<string, AlumniJobsErrorKind> = {
  'RELEASE.OPERATION.DISABLED': 'absent',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'absent',
  RELEASE_AUTHORITY_UNAVAILABLE: 'absent',
  'ALUMNI.CAPABILITY.DENIED': 'forbidden',
  'ALUMNI.JOB.NOT_FOUND': 'not_found',
  'ALUMNI.JOB.POSTER_UNVERIFIED': 'poster_unverified',
  'ALUMNI.JOB.EXPIRY_INVALID': 'expiry_invalid',
  'ALUMNI.JOB.DESTINATION_INVALID': 'destination_invalid',
  'ALUMNI.JOB.SELF_MODERATION': 'self_moderation',
  'ALUMNI.JOB.VERSION_CONFLICT': 'conflict',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'conflict',
  'ALUMNI.JOB.CLAIM_REFUSED': 'claim_refused',
  'ALUMNI.JOB.UNSOLICITED_CONTACT': 'unsolicited_contact',
  'ALUMNI.APPLICATION.UNSUPPORTED': 'application_unsupported',
  'VALIDATION.FAILED': 'validation',
  'VALIDATION.FIELD_REQUIRED': 'validation',
  TOO_MANY_REQUESTS: 'rate_limited',
  'AUTH.RATE_LIMITED': 'rate_limited',
};

export const ALUMNI_JOBS_ERROR_MESSAGE: Record<AlumniJobsErrorKind, string> = {
  absent: 'This is not available.',
  offline: 'You are offline. Jobs need a connection; nothing is saved on this device.',
  indeterminate:
    'We could not confirm whether this went through. Try again: the same request is never applied twice.',
  conflict: 'This posting changed since you opened it. Nothing was saved.',
  self_moderation: 'You posted this job, so another moderator must make the decision.',
  poster_unverified: 'Your account is not verified to post jobs for this school.',
  destination_invalid:
    'The employer link was not accepted. Use a secure https link to the employer site.',
  expiry_invalid: 'Choose an expiry date in the future.',
  not_found: 'This posting is no longer available.',
  claim_refused: 'Postings cannot state qualifications, safety or hiring outcomes.',
  application_unsupported: 'BrightPath does not collect CVs or applications.',
  unsolicited_contact: 'Direct contact with alumni is not permitted.',
  forbidden: 'You do not have permission to do this.',
  validation: 'Some details are missing or too long. Check the form and try again.',
  rate_limited: 'Too many requests. Wait a moment and try again.',
  error: 'Something went wrong. Try again.',
};

interface ErrorShape {
  response?: { data?: unknown };
}

/** Reads `error.code` from the canonical envelope, or a top-level `code`. */
export function alumniJobsErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const body = (error as ErrorShape).response?.data;
  if (typeof body !== 'object' || body === null) return null;
  const envelope = (body as { error?: { code?: unknown } }).error;
  if (envelope && typeof envelope.code === 'string') return envelope.code;
  const top = (body as { code?: unknown }).code;
  return typeof top === 'string' ? top : null;
}

function detailReason(error: unknown): string | undefined {
  const body = (error as ErrorShape | null)?.response?.data as
    | { error?: { details?: { reason?: unknown } } }
    | undefined;
  const reason = body?.error?.details?.reason;
  return typeof reason === 'string' ? reason : undefined;
}

/**
 * No response at all is offline when the browser says so, otherwise
 * indeterminate: a mutation may have committed, so the caller keeps the same
 * intent for the retry and the server replays instead of applying twice.
 */
export function classifyAlumniJobsError(error: unknown): AlumniJobsError {
  const code = alumniJobsErrorCode(error);
  const hasResponse =
    typeof error === 'object' && error !== null && (error as ErrorShape).response !== undefined;
  let kind: AlumniJobsErrorKind;
  if (code && CODE_KIND[code]) kind = CODE_KIND[code];
  else if (!hasResponse) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    kind = offline ? 'offline' : 'indeterminate';
  } else kind = 'error';
  return { kind, code, message: ALUMNI_JOBS_ERROR_MESSAGE[kind], reason: detailReason(error) };
}

/**
 * Classify a failed WRITE (INV-VERIFY-191): a 408 or a 5xx with no known code
 * leaves the outcome as uncertain as no answer, so it reads "We could not confirm whether this
 * went through" and the caller's retry of the same payload reuses its intent.
 */
export function classifyAlumniJobsSaveError(error: unknown): AlumniJobsError {
  const classified = classifyAlumniJobsError(error);
  if (classified.kind !== 'error' || !isSaveOutcomeUnknown(error)) return classified;
  return { ...classified, kind: 'indeterminate', message: ALUMNI_JOBS_ERROR_MESSAGE.indeterminate };
}

/** A section whose operation is not admitted renders nothing (denied = absent). */
export function isAbsent(error: AlumniJobsError | null): boolean {
  return error?.kind === 'absent';
}
