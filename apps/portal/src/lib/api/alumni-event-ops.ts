/**
 * Feature 48 event-operations client (US-48.5..US-48.9, FR-008..FR-014).
 *
 * Every call is a backend mutation through `backendApi` (never Supabase). Each
 * one carries the `Idempotency-Key` header AND a body `intent_id`, both equal
 * to the caller's stable intent, so a reconcile after an indeterminate answer
 * replays the committed fact instead of creating a second one.
 *
 * Errors are discriminated by the canonical envelope `error.code`, never by
 * HTTP status. A failure without a code (transport, gateway) is
 * `indeterminate`: the effect may have committed, so the UI offers a
 * reconcile with the SAME intent and never a blind repeat.
 *
 * No GET read projection exists for check-ins, attendance decisions, media or
 * thank-yous (the spec API Requirements table defines none), so this client
 * exposes mutations only. TODO(OQ-48-PORTAL-READS): operator read projections.
 */
import { backendApi } from './backendApi';

// ---------- response shapes (mirror backend *ResponseDto classes) ----------

export interface AlumniEventOpsPublication {
  publication_id: string; event_id: string; event_version: number;
  state: 'PUBLISHED' | 'SUPERSEDED' | string;
  audience_size: number; capacity: number;
  window_start: string; window_end: string; published_at: string;
}

export interface AlumniEventOpsInvitationDispatch {
  publication_id: string; event_id: string; event_version: number;
  queued: number; dispatched: number; denied: number; failed: number;
  denial_code: string | null;
}

/** Participation never grants any disclosure: the server answers `false` for all three. */
export interface AlumniEventOpsDerivedPermissions { media: false; feedback: false; messaging: false }

export interface AlumniEventOpsCheckIn {
  id: string; event_id: string; event_version: number; occurred_at: string;
  corrects_id: string | null;
  reassessment_required: number;
  derived_permissions: AlumniEventOpsDerivedPermissions;
}

export type AlumniEventOpsAttendanceOutcome = 'PRESENT' | 'ABSENT';

export interface AlumniEventOpsAttendanceDecision {
  id: string; event_id: string; event_version: number; check_in_id: string;
  outcome: AlumniEventOpsAttendanceOutcome; reason: string;
  version: number; supersedes_version: number | null;
  derived_permissions: AlumniEventOpsDerivedPermissions;
}

export interface AlumniEventOpsMediaVersion {
  id: string; event_id: string; version: number; fields: string[]; audience: string;
  state: 'DRAFT' | 'PUBLISHED' | string;
  subject_count: number; published_at: string | null;
}

export interface AlumniEventOpsFeedbackReceipt {
  id: string; event_id: string; version: number; receipt_id: string; audience: string; submitted_at: string;
}

export interface AlumniEventOpsThanksComposed {
  id: string; event_id: string; content_ref: string; channel: string; purpose_approval_id: string; created_at: string;
}

export interface AlumniEventOpsThanksDispatch {
  thanks_id: string; dispatch_id: string; delivery_identity: string;
  delivery_state: 'PENDING' | 'SENT' | 'FAILED';
}

// ---------- errors ----------

export type AlumniEventOpsErrorKind =
  | 'disabled' | 'denied' | 'not_found' | 'conflict' | 'intent_reused' | 'consent_missing'
  | 'unprocessable' | 'validation' | 'rate_limited' | 'unauthenticated' | 'offline'
  | 'indeterminate' | 'unknown';

const CODE_KIND: Record<string, AlumniEventOpsErrorKind> = {
  'RELEASE.OPERATION.DISABLED': 'disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'disabled',
  RELEASE_AUTHORITY_UNAVAILABLE: 'disabled',
  'ALUMNI.CAPABILITY.MISSING': 'denied',
  'ALUMNI.EVENT.SEPARATION_REQUIRED': 'denied',
  FORBIDDEN: 'denied',
  'ALUMNI.VERSION.STALE': 'conflict',
  CONFLICT: 'conflict',
  'ALUMNI.INTENT.REUSED': 'intent_reused',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'intent_reused',
  'ALUMNI.CONSENT.MISSING': 'consent_missing',
  'ALUMNI.EVENT.EVIDENCE_REQUIRED': 'unprocessable',
  'ALUMNI.EVENT.PUBLICATION_INVALID': 'unprocessable',
  'ALUMNI.PROVIDER.UNADMITTED': 'unprocessable',
  'ALUMNI.FIELD.NOT_PERMITTED': 'unprocessable',
  UNPROCESSABLE_ENTITY: 'unprocessable',
  'VALIDATION.FAILED': 'validation',
  'VALIDATION.FIELD_INVALID': 'validation',
  'VALIDATION.FIELD_REQUIRED': 'validation',
  BAD_REQUEST: 'validation',
  NOT_FOUND: 'not_found',
  'RESOURCE.NOT_FOUND': 'not_found',
  TOO_MANY_REQUESTS: 'rate_limited',
  'AUTH.RATE_LIMITED': 'rate_limited',
  UNAUTHORIZED: 'unauthenticated',
  // Server-side failures after the request was accepted may have committed.
  INTERNAL_SERVER_ERROR: 'indeterminate',
  BAD_GATEWAY: 'indeterminate',
  SERVICE_UNAVAILABLE: 'indeterminate',
  UNKNOWN_ERROR: 'indeterminate',
};

export class AlumniEventOpsError extends Error {
  constructor(
    public readonly kind: AlumniEventOpsErrorKind,
    public readonly code: string | null,
    message: string,
    public readonly details: Record<string, unknown> | null = null,
  ) {
    super(message);
    this.name = 'AlumniEventOpsError';
  }
}

type Envelope = { code?: unknown; message?: unknown; details?: unknown };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function envelopeOf(error: unknown): Envelope | undefined {
  if (!isRecord(error) || !isRecord(error.response)) return undefined;
  const data = error.response.data;
  return isRecord(data) && isRecord(data.error) ? (data.error as Envelope) : undefined;
}

/** Classify any thrown value by envelope code. No code means indeterminate. */
export function classifyAlumniEventOpsError(error: unknown): AlumniEventOpsError {
  if (error instanceof AlumniEventOpsError) return error;
  const envelope = envelopeOf(error);
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const message = typeof envelope?.message === 'string' ? envelope.message : 'The server gave no outcome.';
  const details = envelope && isRecord(envelope.details) ? envelope.details : null;
  if (!code) return new AlumniEventOpsError('indeterminate', null, message, null);
  return new AlumniEventOpsError(CODE_KIND[code] ?? 'unknown', code, message, details);
}

// ---------- transport ----------

const INTENT_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

/** A fresh logical intent. Reuse the SAME value to reconcile an indeterminate attempt. */
export function newAlumniEventOpsIntent(): string {
  return `ev48:${crypto.randomUUID()}`;
}

export interface AlumniEventOpsScope { organizationId: string; intentId: string }

async function post<T>(
  path: string,
  scope: AlumniEventOpsScope,
  body: Record<string, unknown>,
  options: { omitOrganization?: boolean } = {},
): Promise<T> {
  if (!INTENT_PATTERN.test(scope.intentId)) {
    throw new AlumniEventOpsError('validation', null, 'Intent id is not in the accepted form.');
  }
  // Connected-only: nothing is queued or saved locally (spec States: offline).
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AlumniEventOpsError('offline', null, 'You are offline. Nothing was sent or saved.');
  }
  try {
    const { data } = await backendApi.post<T>(
      path,
      options.omitOrganization
        ? { ...body, intent_id: scope.intentId }
        : { ...body, intent_id: scope.intentId, organization_id: scope.organizationId },
      { headers: { 'Idempotency-Key': scope.intentId } },
    );
    return data;
  } catch (error: unknown) {
    throw classifyAlumniEventOpsError(error);
  }
}

const seg = (value: string | number) => encodeURIComponent(String(value));
const eventPath = (eventId: string) => `/alumni/events/${seg(eventId)}`;

// ---------- US-48.5 publication + invitations ----------

export function publishAlumniEventVersion(eventId: string, version: number, scope: AlumniEventOpsScope) {
  // OP-DEDUP-FU-PORTAL-ALUMNI: the surviving feature 46 publish derives the
  // school from the event record and accepts only intent_id in the body.
  return post<AlumniEventOpsPublication>(`${eventPath(eventId)}/versions/${seg(version)}/publish`, scope, {}, {
    omitOrganization: true,
  });
}

export function dispatchAlumniEventInvitations(eventId: string, publicationId: string, scope: AlumniEventOpsScope) {
  return post<AlumniEventOpsInvitationDispatch>(`${eventPath(eventId)}/invitations/dispatch`, scope, {
    publication_id: publicationId,
  });
}

// ---------- US-48.6 check-in + attendance ----------

export interface AlumniEventOpsCheckInInput { eventVersion: number; participantId: string; occurredAt: string }

export function recordAlumniEventCheckIn(eventId: string, input: AlumniEventOpsCheckInInput, scope: AlumniEventOpsScope) {
  return post<AlumniEventOpsCheckIn>(`${eventPath(eventId)}/check-ins`, scope, {
    event_version: input.eventVersion,
    participant_id: input.participantId,
    occurred_at: input.occurredAt,
  });
}

export interface AlumniEventOpsCorrectionInput { occurredAt: string; reason: string }

export function correctAlumniEventCheckIn(
  eventId: string, checkInId: string, input: AlumniEventOpsCorrectionInput, scope: AlumniEventOpsScope,
) {
  return post<AlumniEventOpsCheckIn>(`${eventPath(eventId)}/check-ins/${seg(checkInId)}/corrections`, scope, {
    occurred_at: input.occurredAt,
    reason: input.reason,
  });
}

export interface AlumniEventOpsAttendanceInput {
  eventVersion: number; participantId: string; checkInId: string;
  outcome: AlumniEventOpsAttendanceOutcome; reason: string; expectedVersion: number;
}

export function recordAlumniEventAttendanceDecision(
  eventId: string, input: AlumniEventOpsAttendanceInput, scope: AlumniEventOpsScope,
) {
  return post<AlumniEventOpsAttendanceDecision>(`${eventPath(eventId)}/attendance-decisions`, scope, {
    event_version: input.eventVersion,
    participant_id: input.participantId,
    check_in_id: input.checkInId,
    outcome: input.outcome,
    reason: input.reason,
    expected_version: input.expectedVersion,
  });
}

// ---------- US-48.7 media ----------

export interface AlumniEventOpsMediaDraftInput {
  objectRef: string; fields: string[]; audience: string; subjectParticipantIds: string[];
}

export function draftAlumniEventMedia(eventId: string, input: AlumniEventOpsMediaDraftInput, scope: AlumniEventOpsScope) {
  return post<AlumniEventOpsMediaVersion>(`${eventPath(eventId)}/media`, scope, {
    object_ref: input.objectRef,
    fields: input.fields,
    audience: input.audience,
    subject_participant_ids: input.subjectParticipantIds,
  });
}

export function publishAlumniEventMedia(
  eventId: string, mediaId: string, input: { version: number; audience: string }, scope: AlumniEventOpsScope,
) {
  return post<AlumniEventOpsMediaVersion>(`${eventPath(eventId)}/media/${seg(mediaId)}/publish`, scope, {
    version: input.version,
    audience: input.audience,
  });
}

// ---------- US-48.8 feedback ----------

export interface AlumniEventOpsFeedbackAnswer { question_ref: string; choice_ref: string }

export function submitAlumniEventFeedback(
  eventId: string,
  input: { participantId: string; answers: AlumniEventOpsFeedbackAnswer[] },
  scope: AlumniEventOpsScope,
) {
  return post<AlumniEventOpsFeedbackReceipt>(`${eventPath(eventId)}/feedback`, scope, {
    participant_id: input.participantId,
    answers: input.answers,
  });
}

// ---------- US-48.9 thanks ----------

export function composeAlumniEventThanks(
  eventId: string,
  input: { recipientParticipantId: string; contentRef: string; channel?: string },
  scope: AlumniEventOpsScope,
) {
  return post<AlumniEventOpsThanksComposed>(`${eventPath(eventId)}/thanks`, scope, {
    recipient_participant_id: input.recipientParticipantId,
    content_ref: input.contentRef,
    ...(input.channel ? { channel: input.channel } : {}),
  });
}

export function dispatchAlumniEventThanks(eventId: string, thanksId: string, scope: AlumniEventOpsScope) {
  return post<AlumniEventOpsThanksDispatch>(`${eventPath(eventId)}/thanks/${seg(thanksId)}/dispatch`, scope, {});
}
