/**
 * Feature 46 screen states (Screen Requirements, "States"): every failure of
 * an alumni event operation is classified by the shared error envelope CODE
 * (clients discriminate by code, never by status alone) into one truthful
 * state. A write whose outcome is unknown is INDETERMINATE: the UI offers a
 * status check that replays the SAME intent, never a fresh repeat.
 */
import { isAxiosError } from 'axios';

export type AlumniOperationState =
  | 'denied'
  | 'not_found'
  | 'conflict'
  | 'indeterminate'
  | 'offline'
  | 'expired_window'
  | 'refused'
  | 'rate_limited'
  | 'error';

export interface ClassifiedAlumniError {
  state: AlumniOperationState;
  code: string | null;
  status: number | null;
  details: Record<string, unknown> | null;
}

const RELEASE_DENIAL_CODES = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
]);

const WINDOW_CODES = new Set(['ALUMNI.RESERVATION.WINDOW_NOT_OPEN']);

function envelope(error: unknown): { code: string | null; details: Record<string, unknown> | null } {
  if (!isAxiosError(error)) return { code: null, details: null };
  const body = error.response?.data as { error?: { code?: unknown; details?: unknown } } | undefined;
  const code = typeof body?.error?.code === 'string' ? body.error.code : null;
  const details =
    body?.error?.details && typeof body.error.details === 'object'
      ? (body.error.details as Record<string, unknown>)
      : null;
  return { code, details };
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function classifyAlumniError(
  error: unknown,
  kind: 'read' | 'write' = 'read',
): ClassifiedAlumniError {
  const { code, details } = envelope(error);
  const status = isAxiosError(error) ? (error.response?.status ?? null) : null;
  const base = { code, status, details };
  if (code && RELEASE_DENIAL_CODES.has(code)) return { ...base, state: 'denied' };
  if (code && WINDOW_CODES.has(code)) return { ...base, state: 'expired_window' };
  if (isAxiosError(error) && !error.response) {
    if (isOffline()) return { ...base, state: 'offline' };
    // No response: a write may have committed, so its outcome is unknown.
    return { ...base, state: kind === 'write' ? 'indeterminate' : 'error' };
  }
  if (status === 401 || status === 403) return { ...base, state: 'denied' };
  if (status === 404) return { ...base, state: 'not_found' };
  if (status === 409) return { ...base, state: 'conflict' };
  if (status === 429) return { ...base, state: 'rate_limited' };
  if (status === 400 || status === 422) return { ...base, state: 'refused' };
  if (status !== null && status >= 500) {
    return { ...base, state: kind === 'write' ? 'indeterminate' : 'error' };
  }
  return { ...base, state: 'error' };
}

/** A definitive answer ends the intent; an unknown outcome keeps it for a replay. */
export function keepsIntent(classified: ClassifiedAlumniError): boolean {
  return classified.state === 'indeterminate' || classified.state === 'offline';
}

const REFUSAL_COPY: Record<string, string> = {
  'ALUMNI.RESERVATION.TRANSITION_INVALID': 'This change is not allowed from the current state.',
  'ALUMNI.RESERVATION.DUPLICATE_ACTIVE': 'An active reservation already exists for this alumnus.',
  'ALUMNI.EVENT.CAPACITY_EXCEEDED': 'The event is at capacity. No place was reserved.',
  'ALUMNI.EVENT.NOT_PUBLISHED': 'This event version is not published.',
  'ALUMNI.CHECKIN.VERSION_MISMATCH': 'The check-in named a different event version.',
  'ALUMNI.CHECKIN.PARTICIPANT_INVALID': 'This participant is not registered for this event.',
  'ALUMNI.CHECKIN.ALREADY_RECORDED': 'Valid check-in evidence already exists for this participant.',
  'ALUMNI.CHECKIN.ALREADY_CORRECTED': 'This evidence has already been corrected.',
  'ALUMNI.ATTENDANCE.REFUSED': 'The attendance decision was refused.',
  'ALUMNI.ATTENDANCE.VERSION_STALE': 'Another attendance decision was recorded first.',
  'ALUMNI.GUEST.MINOR_REFUSED': 'Minor guests cannot be admitted.',
  'ALUMNI.GUEST.CONSENT_MISSING': 'Each guest needs current consent evidence.',
  'ALUMNI.GUEST.POLICY_UNDECIDED': 'Guest rules are not decided for this school yet.',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST:
    'This action was already sent with different content. Reload before trying again.',
};

const ATTENDANCE_REASON_COPY: Record<string, string> = {
  attendance_evidence_required: '"Present" needs valid check-in evidence first.',
  attendance_evidence_contradicts: '"No-show" contradicts recorded check-in evidence.',
  attendance_event_not_ended: '"No-show" can only be decided after the event ends.',
  attendance_version_stale: 'Another attendance decision was recorded first.',
};

const STATE_COPY: Record<AlumniOperationState, string> = {
  denied: 'You do not have access to this alumni event operation.',
  not_found: 'Not found. It may belong to another school or no longer exist.',
  conflict: 'This record changed. Review the current values before trying again.',
  indeterminate:
    'We could not confirm whether this was saved. Check its status; this does not repeat the action.',
  offline: 'You are offline. Alumni event operations need a connection; nothing was saved on this device.',
  expired_window: 'The registration window is not open. No place was reserved.',
  refused: 'The request was refused.',
  rate_limited: 'Too many requests. Wait a moment, then try again.',
  error: 'Something went wrong while loading. This is not an empty result.',
};

export function describeAlumniError(classified: ClassifiedAlumniError): string {
  const reason = classified.details?.reason;
  if (typeof reason === 'string' && ATTENDANCE_REASON_COPY[reason]) return ATTENDANCE_REASON_COPY[reason];
  if (classified.code && REFUSAL_COPY[classified.code]) return REFUSAL_COPY[classified.code];
  return STATE_COPY[classified.state];
}

/** 409 "shows both versions": the version the operator used and the current one. */
export function conflictVersions(
  classified: ClassifiedAlumniError,
  usedVersion: number | null,
): { used: number | null; current: number | null } | null {
  if (classified.state !== 'conflict') return null;
  const current = classified.details?.published_version;
  return { used: usedVersion, current: typeof current === 'number' ? current : null };
}
