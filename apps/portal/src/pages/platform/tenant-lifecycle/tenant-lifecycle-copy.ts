/**
 * Copy and failure classification for the operator provisioning and tenant lifecycle
 * screens (feature 14, US-14.4). Every visible string lives here as a key so a reviewed
 * locale can replace it later (English is the only enabled language, OWNER-UX-001).
 * Failures are discriminated by the envelope `code` only; an HTTP status is never read.
 */
import {
  LIFECYCLE_ERROR_CODES as CODES,
  hasServerResponse,
  lifecycleErrorCode,
  type ProvisioningState,
  type TenantLifecycleTransition,
} from '@/lib/api/platform-tenant-lifecycle';

export const COPY = {
  onlineRequired: 'Online required',
  offline: 'You are offline. Nothing was saved.',
  denied: 'You do not have access to this page.',
  session: 'Your session has ended. Sign in again, then retry.',
  rateLimited: 'Too many attempts. Wait a minute, then try again.',
  provisioning: {
    title: 'Provisioning status',
    description: 'Set up one school and follow the request until it is confirmed.',
    empty: 'No provisioning request is selected. Send a request or look one up by its reference.',
    notFound:
      'No provisioning request was found for this reference. If you sent one, enter its details again to retry it.',
    pending:
      'Setup is not finished yet. You can safely try again; it will not create a second school.',
    resumable: 'Setup is pending and can be resumed.',
    unconfirmed: 'Not confirmed. Retry resolves the same request.',
    unavailable: 'Provisioning is not available in this release.',
    verifierUnavailable:
      'Provisioning is not available: owner identity verification is not set up yet. Nothing was created.',
    profileInvalid:
      'The country, institution type or organization shape is not valid. Nothing was created. Correct it and send again; it stays the same request.',
    subjectConflict:
      'Refused. This owner address does not match the request or already has a setup in progress. No second school or owner was created.',
    reused:
      'This reference was already used with different details. Nothing changed. Start a new request to send different details.',
    invalid: 'Some details are not valid. Nothing was created. Check the fields and send again.',
    failed:
      'Setup did not complete and nothing was confirmed. You can safely try again; it will not create a second school.',
    retryNeedsDetails: 'Enter the request details again to retry this request.',
    loading: 'Checking provisioning status',
    formLabel: 'New provisioning request',
    sending: 'Sending provisioning request',
    ownerEmailLabel: 'Owner work email',
    ownerEmailHelp: 'The school owner receives a single-use invitation here. They get access only after they accept it.',
    countryLabel: 'Country code',
    countryHelp: 'Two capital letters, for example KE.',
    institutionTypeLabel: 'Institution type',
    institutionTypeHelp: 'Lower-case letters, digits and underscores, for example secondary_school.',
    institutionNameLabel: 'School name',
    topologyLabel: 'Organization shape',
    topologyStandalone: 'One standalone school',
    legalAckLabel: 'The owner has accepted the legal terms for this school.',
    send: 'Send request',
    retry: 'Retry',
    refresh: 'Check status',
    startNew: 'Start a new request',
    lookupLabel: 'Request reference',
    lookupHelp: 'The reference shown when the request was sent.',
    lookup: 'Look up',
    referenceLine: (intentId: string) => `Request reference: ${intentId}`,
    tenantLine: (tenantId: string) => `Tenant: ${tenantId}`,
    schoolLine: (schoolId: string) => `School: ${schoolId}`,
    stepRequested: 'Request recorded',
    stepCommitted: 'Setup confirmed',
    committed: 'Setup is confirmed. One school and a pending subscription exist.',
    ownerInvited: 'Owner invited, not yet accepted. Nobody can use this school until the owner accepts.',
    ownerAccepted: 'The owner accepted the invitation and has access.',
    ownerUnusable:
      'The owner invitation can no longer be used. Nobody has access to this school. Issue a new administrator invitation.',
    ownerExpiresLine: (iso: string) => `Invitation expires: ${iso}`,
    abandoned: 'This request expired before it finished. Nothing was kept. Start a new request.',
  },
  lifecycle: {
    title: 'Tenant lifecycle',
    description: 'Review the current state and the transitions the server allows next.',
    notFound: 'Tenant not found.',
    statePending: 'The server has not published a lifecycle state for this tenant.',
    noTransitions: 'No lifecycle transition is available for this tenant.',
    archiveNote: 'Archiving pauses access. No data is deleted, and it can be restored.',
    restoreNote:
      'Restoring returns access. No data is deleted; identity, scope and history stay as they were.',
    unavailable: 'This operation is not available in this release.',
    edgeForbidden:
      'This transition is not allowed from the current state. Nothing changed.',
    reused:
      'This request was already sent with different details. Nothing changed. Review the details and confirm again.',
    unconfirmed: 'Not confirmed. Confirm again to resolve the same request.',
    invalid: 'Some details are not valid. Nothing changed. Check the fields and try again.',
    failed: 'This did not complete and nothing was confirmed. You can safely try again.',
    tenantIdLabel: 'Tenant ID',
    tenantIdHelp: 'The tenant reference (UUID).',
    tenantIdInvalid: 'Enter a valid tenant reference.',
    currentState: 'Current state',
    stateValue: (state: string) => `State: ${state}`,
    lastChange: (label: string) => `Last change effective ${label}`,
    reasonLabel: 'Reason',
    reasonHelp: 'Required. Recorded in the audit history.',
    effectiveLabel: (timeZone: string) => `Effective time (${timeZone})`,
    effectiveHelp: 'When access pauses. Recorded with its time zone offset.',
    confirmTitle: (label: string) => `Confirm: ${label}`,
    confirm: 'Confirm',
    cancel: 'Cancel',
    working: 'Working',
  },
} as const;

export const PROVISIONING_STATE_LABEL: Record<ProvisioningState, string> = {
  PENDING: 'Pending',
  COMMITTED: 'Committed',
  ABANDONED: 'Abandoned',
  FAILED: 'Failed',
};

export const TRANSITION_LABEL: Record<TenantLifecycleTransition, string> = {
  ARCHIVE: 'Archive tenant',
  RESTORE: 'Restore tenant',
};

export const TRANSITION_DONE: Record<TenantLifecycleTransition, string> = {
  ARCHIVE: 'Tenant archived. No data was deleted.',
  RESTORE: 'Tenant restored. No data was deleted.',
};

export type FailureKind =
  | 'denied'
  | 'unavailable'
  | 'unconfirmed'
  | 'not_found'
  | 'refused'
  | 'reused'
  | 'invalid'
  | 'rate_limited'
  | 'session'
  | 'error';

export interface LifecycleFailure {
  kind: FailureKind;
  message: string;
  /** Support reference only; never the basis of what the operator may do next. */
  code: string | null;
}

export type FailureContext = 'provisioning' | 'lifecycle';

const DENIED_CODES: readonly string[] = [
  CODES.FORBIDDEN,
  CODES.OPERATION_NOT_PERMITTED,
  CODES.ROLE_INSUFFICIENT,
];
const SESSION_CODES: readonly string[] = [
  CODES.UNAUTHORIZED,
  CODES.TOKEN_EXPIRED,
  CODES.SESSION_EXPIRED,
];
/** The single disabled-operation response, in its current and its target spelling. */
const DISABLED_CODES: readonly string[] = [
  CODES.OPERATION_DISABLED,
  CODES.RELEASE_AUTHORITY_UNAVAILABLE,
  CODES.RELEASE_AUTHORITY_UNAVAILABLE_LEGACY,
];

/** Classify a failed call by its envelope code. No response at all means "not confirmed". */
export function classifyFailure(error: unknown, context: FailureContext): LifecycleFailure {
  const code = lifecycleErrorCode(error);
  const text = COPY[context];
  const of = (kind: FailureKind, message: string): LifecycleFailure => ({ kind, message, code });

  if (!hasServerResponse(error)) return of('unconfirmed', text.unconfirmed);
  if (code !== null && DENIED_CODES.includes(code)) return of('denied', COPY.denied);
  if (code !== null && SESSION_CODES.includes(code)) return of('session', COPY.session);
  if (code !== null && DISABLED_CODES.includes(code)) return of('unavailable', text.unavailable);
  if (code === CODES.RATE_LIMITED) return of('rate_limited', COPY.rateLimited);
  if (code === CODES.NOT_FOUND) return of('not_found', text.notFound);
  if (code === CODES.INTENT_REUSED) return of('reused', text.reused);
  if (code === CODES.VALIDATION_FAILED) return of('invalid', text.invalid);

  if (context === 'provisioning') {
    if (code === CODES.VERIFIER_UNAVAILABLE) {
      return of('unavailable', COPY.provisioning.verifierUnavailable);
    }
    if (code === CODES.PROFILE_INVALID) return of('invalid', COPY.provisioning.profileInvalid);
    if (code === CODES.SUBJECT_CONFLICT) return of('refused', COPY.provisioning.subjectConflict);
  } else if (code === CODES.EDGE_FORBIDDEN) {
    return of('refused', COPY.lifecycle.edgeForbidden);
  }
  return of('error', text.failed);
}

/** Instant with its time zone spelled out, so an effective time is never ambiguous. */
export function formatInstant(iso: string): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'long' }).format(
    instant
  );
}

/** The operator's own time zone name, shown next to the effective-time field. */
export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** `YYYY-MM-DDTHH:mm` in the operator's zone to an ISO 8601 instant with an explicit offset. */
export function localInputToInstant(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const instant = new Date(value);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}
