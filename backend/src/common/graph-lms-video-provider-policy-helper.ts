/**
 * BPB-LMS-VIDEO-PROVIDER D2 - policy-input and target-contract boundary.
 *
 * Pure verdict functions for live video lessons: the per-operation approval
 * gate (FR-001), scheduling replay and provider-outcome rules (FR-002), the
 * callback authentication and correlation verdicts (FR-003), the recording
 * authorization and state machine (FR-004) and the opaque-identity contract
 * validator for course and timetable rows (FR-005).
 *
 * Deliberately has NO I/O: no Prisma, no Nest, no clock (callers pass `now`),
 * no network. Hashing and constant-time comparison use node:crypto, which is
 * computation, not I/O. It enables no route and grants no authority by itself:
 * services gather tenant- and school-scoped facts and ask this module for the
 * verdict. A provider brand or SDK supplies none of the approval inputs.
 *
 * Spec: features/feature-72-lms-video-provider.md (FR-001..FR-005).
 */
import { createHash, timingSafeEqual } from 'node:crypto';

// --------------------------------------------------------------- vocabulary

export const VIDEO_OPERATIONS = ['schedule', 'join', 'record'] as const;
export type VideoOperation = (typeof VIDEO_OPERATIONS)[number];

/** FR-001: every input is independently required for every operation. */
export const VIDEO_APPROVAL_INPUTS = [
  'release_profile',
  'provider',
  'account',
  'country',
  'age',
  'privacy',
  'accessibility',
  'credential_custody',
  'webhook_reconciliation',
  'outage',
  'residency_retention',
  'cost_owner',
  'kill_switch',
] as const;
export type VideoApprovalInput = (typeof VIDEO_APPROVAL_INPUTS)[number];

/** Signals carry opaque identifiers only (SC-006). */
export const VIDEO_SIGNALS = {
  sessionIndeterminateAge: 'video_session_indeterminate_age',
  joinDenied: 'join_denied',
  recordingQuarantineAge: 'recording_quarantine_age',
  callbackAccepted: 'video_callback_accepted_total',
  callbackRejected: 'video_callback_rejected_total',
  callbackHeld: 'video_callback_held_total',
} as const;

// --------------------------------------------------------- FR-001: the gate

/**
 * One row of `lms_video_provider_profiles` as facts. Every `*_ref` is an
 * opaque evidence reference; an empty or absent value is missing evidence.
 * `release_profile_lists_operation` is the projection of the admitted signed
 * release profile (ADR-007); a row can never enable an unlisted operation.
 */
export interface VideoProviderProfileFacts {
  readonly operation: VideoOperation;
  readonly release_profile_lists_operation: boolean;
  readonly provider_ref?: string | null;
  readonly account_ref?: string | null;
  readonly country_code?: string | null;
  readonly age_policy_ref?: string | null;
  readonly privacy_evidence_ref?: string | null;
  readonly accessibility_evidence_ref?: string | null;
  readonly custody_ref?: string | null;
  readonly webhook_reconciliation_ref?: string | null;
  readonly outage_ref?: string | null;
  readonly residency_retention_ref?: string | null;
  readonly cost_owner_ref?: string | null;
  readonly kill_switch_ref?: string | null;
  readonly kill_switch_tripped?: boolean | null;
}

const INPUT_FIELD: Readonly<
  Record<
    Exclude<VideoApprovalInput, 'release_profile'>,
    keyof VideoProviderProfileFacts
  >
> = {
  provider: 'provider_ref',
  account: 'account_ref',
  country: 'country_code',
  age: 'age_policy_ref',
  privacy: 'privacy_evidence_ref',
  accessibility: 'accessibility_evidence_ref',
  credential_custody: 'custody_ref',
  webhook_reconciliation: 'webhook_reconciliation_ref',
  outage: 'outage_ref',
  residency_retention: 'residency_retention_ref',
  cost_owner: 'cost_owner_ref',
  kill_switch: 'kill_switch_ref',
};

export interface VideoOperationVerdict {
  readonly operation: VideoOperation;
  readonly enabled: boolean;
  /** Names every missing approval input, in the stable vocabulary order. */
  readonly missing: readonly VideoApprovalInput[];
  readonly kill_switch_tripped: boolean;
}

const present = (value: unknown): boolean =>
  typeof value === 'string' && value.trim().length > 0;

/**
 * FR-001 / US-72.1. No row means every input is missing. Installing an SDK or
 * naming a brand is not an input: the verdict reads only recorded evidence.
 */
export function evaluateVideoOperation(
  operation: VideoOperation,
  facts: VideoProviderProfileFacts | null | undefined,
): VideoOperationVerdict {
  if (!facts || facts.operation !== operation) {
    return {
      operation,
      enabled: false,
      missing: [...VIDEO_APPROVAL_INPUTS],
      kill_switch_tripped: false,
    };
  }
  const missing: VideoApprovalInput[] = [];
  if (facts.release_profile_lists_operation !== true) {
    missing.push('release_profile');
  }
  for (const input of VIDEO_APPROVAL_INPUTS) {
    if (input === 'release_profile') continue;
    if (!present(facts[INPUT_FIELD[input]])) missing.push(input);
  }
  const tripped = facts.kill_switch_tripped === true;
  return {
    operation,
    enabled: missing.length === 0 && !tripped,
    missing,
    kill_switch_tripped: tripped,
  };
}

/** The operator/admin profile view: one verdict per operation, never omitted. */
export function evaluateVideoProfile(
  rows: readonly VideoProviderProfileFacts[],
): VideoOperationVerdict[] {
  return VIDEO_OPERATIONS.map((operation) =>
    evaluateVideoOperation(
      operation,
      rows.find((row) => row.operation === operation),
    ),
  );
}

// ------------------------------------------------ FR-002: schedule and join

export interface LessonIntervalFacts {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly classSectionId: string;
  readonly subjectId: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly timezone: string;
}

/** The lesson-version identity: one room per (scope, class, subject, interval). */
export function lessonVersionKey(facts: LessonIntervalFacts): string {
  return sha256Hex(
    [
      facts.tenantId,
      facts.organizationId,
      facts.classSectionId,
      facts.subjectId,
      facts.startsAt.toISOString(),
      facts.endsAt.toISOString(),
      facts.timezone,
    ].join('\u0000'),
  );
}

/** Provider correlation id: derived, never random, so a retry finds the room. */
export function providerCorrelationKey(
  lessonId: string,
  version: number,
): string {
  return `lesson:${lessonId}:v${version}`;
}

export type ScheduleAuthorityRefusal =
  | 'operation_disabled'
  | 'capability_missing'
  | 'assignment_not_current'
  | 'interval_invalid';

export interface ScheduleAuthorityFacts {
  readonly operationEnabled: boolean;
  readonly hasCapability: boolean;
  readonly assignmentCurrent: boolean;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

/** FR-002: only a current authorized teacher, only a valid interval. */
export function evaluateScheduleAuthority(
  facts: ScheduleAuthorityFacts,
): ScheduleAuthorityRefusal | null {
  if (!facts.operationEnabled) return 'operation_disabled';
  if (!facts.hasCapability) return 'capability_missing';
  if (!facts.assignmentCurrent) return 'assignment_not_current';
  if (
    Number.isNaN(facts.startsAt.getTime()) ||
    Number.isNaN(facts.endsAt.getTime()) ||
    facts.endsAt.getTime() <= facts.startsAt.getTime()
  ) {
    return 'interval_invalid';
  }
  return null;
}

export type ScheduleReplayVerdict = 'new' | 'replay' | 'already_scheduled';

/**
 * A repeat with the same intent and digest replays; a different intent for an
 * existing lesson version is LESSON_ALREADY_SCHEDULED and creates nothing.
 */
export function decideScheduleReplay(
  existing: { intent_id: string; request_digest: string } | null,
  request: { intent_id: string; request_digest: string },
): ScheduleReplayVerdict {
  if (!existing) return 'new';
  if (
    existing.intent_id === request.intent_id &&
    existing.request_digest === request.request_digest
  ) {
    return 'replay';
  }
  return 'already_scheduled';
}

export type ProviderSessionState =
  'pending' | 'indeterminate' | 'reconciled' | 'failed';

export type ProviderCallOutcome =
  | { readonly kind: 'created'; readonly providerSessionRef: string }
  | { readonly kind: 'found'; readonly providerSessionRef: string }
  | { readonly kind: 'not_found' }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'error' };

/** A timeout is indeterminate, never success and never leave to create again. */
export function sessionStateAfterProviderCall(
  outcome: ProviderCallOutcome,
): ProviderSessionState {
  switch (outcome.kind) {
    case 'created':
    case 'found':
      return 'reconciled';
    case 'timeout':
      return 'indeterminate';
    case 'not_found':
    case 'error':
      return 'failed';
  }
}

/**
 * What the scheduling effect may do next for an existing session row. Only a
 * session with no prior provider call may create; any other state reconciles
 * by the correlation key first (US-72.2: never a second room).
 */
export function nextProviderAction(
  state: ProviderSessionState | null,
): 'create' | 'reconcile' | 'none' {
  if (state === null || state === 'pending') return 'create';
  if (state === 'reconciled') return 'none';
  return 'reconcile';
}

export type JoinRefusal =
  | 'operation_disabled'
  | 'not_a_participant'
  | 'session_not_reconciled'
  | 'lesson_ended';

export function evaluateJoin(facts: {
  readonly operationEnabled: boolean;
  readonly isCurrentParticipant: boolean;
  readonly sessionState: ProviderSessionState | null;
  readonly lessonEndsAt: Date;
  readonly now: Date;
}): JoinRefusal | null {
  if (!facts.operationEnabled) return 'operation_disabled';
  if (!facts.isCurrentParticipant) return 'not_a_participant';
  if (facts.sessionState !== 'reconciled') return 'session_not_reconciled';
  if (facts.now.getTime() >= facts.lessonEndsAt.getTime())
    return 'lesson_ended';
  return null;
}

/** The join capability is short-lived; the profile declares the bound. */
export const JOIN_GRANT_MAX_TTL_SECONDS = 300;

export function joinGrantExpiry(now: Date, ttlSeconds: number): Date {
  const ttl = Math.min(
    Math.max(Math.floor(ttlSeconds), 1),
    JOIN_GRANT_MAX_TTL_SECONDS,
  );
  return new Date(now.getTime() + ttl * 1000);
}

/** Only the hash of a capability is ever stored. */
export function hashCapability(token: string): string {
  return sha256Hex(token);
}

// -------------------------------------------------- FR-003: callbacks

export interface CallbackSecrets {
  readonly current: string;
  /** Accepted only during a rotation overlap. */
  readonly previous?: string | null;
}

export type CallbackAuthRefusal =
  'no_secret' | 'no_raw_body' | 'bad_signature' | 'stale_timestamp';

/** Recommended default tolerance (OPEN under BPB-PROVIDER-WEBHOOK-DELIVERY). */
export const CALLBACK_TOLERANCE_MS = 5 * 60 * 1000;

/**
 * Authenticate the exact raw body. `mac(secret, signedPayload)` is the
 * provider adapter's MAC; this function owns the constant-time comparison,
 * the timestamp window and the rotation overlap.
 */
export function authenticateCallback(input: {
  readonly rawBody: Buffer | null | undefined;
  readonly signature: string | null | undefined;
  readonly timestampSeconds: number | null | undefined;
  readonly secrets: CallbackSecrets | null;
  readonly now: Date;
  readonly toleranceMs?: number;
  readonly mac: (
    secret: string,
    payload: Buffer,
    timestampSeconds: number,
  ) => string;
}): CallbackAuthRefusal | null {
  if (!input.secrets || !present(input.secrets.current)) return 'no_secret';
  if (!input.rawBody || input.rawBody.length === 0) return 'no_raw_body';
  if (!present(input.signature) || !Number.isFinite(input.timestampSeconds)) {
    return 'bad_signature';
  }
  const tolerance = input.toleranceMs ?? CALLBACK_TOLERANCE_MS;
  const skew = Math.abs(
    input.now.getTime() - Number(input.timestampSeconds) * 1000,
  );
  const candidates = [input.secrets.current, input.secrets.previous].filter(
    (secret): secret is string => present(secret),
  );
  const matched = candidates.some((secret) =>
    constantTimeEqual(
      input.mac(
        secret,
        input.rawBody as Buffer,
        Number(input.timestampSeconds),
      ),
      String(input.signature),
    ),
  );
  if (!matched) return 'bad_signature';
  if (skew > tolerance) return 'stale_timestamp';
  return null;
}

export type CallbackCorrelation =
  | 'accepted'
  | 'replay'
  | 'held'
  | 'wrong_session'
  | 'participant_not_in_roster';

/**
 * FR-003 correlation. A known provider event id is a replay (no new effect);
 * an unknown session is held, never applied; a session in another lesson or
 * scope is wrongly correlated and rejected. A participant who left the roster
 * keeps minimized evidence but never gains attendance.
 */
export function correlateCallback(facts: {
  readonly eventAlreadyRecorded: boolean;
  readonly sessionFound: boolean;
  readonly sessionMatchesClaimedLesson: boolean;
  readonly participantInRoster: boolean;
}): CallbackCorrelation {
  if (facts.eventAlreadyRecorded) return 'replay';
  if (!facts.sessionFound) return 'held';
  if (!facts.sessionMatchesClaimedLesson) return 'wrong_session';
  if (!facts.participantInRoster) return 'participant_not_in_roster';
  return 'accepted';
}

/**
 * Participation is evidence, never attendance. There is deliberately no input
 * that makes this return anything else: only the approved academic rule and an
 * authorized human correction (other features) can mark attendance.
 */
export function attendanceEffectOfParticipation(): 'none' {
  return 'none';
}

// -------------------------------------------------- FR-004: recording

export const RECORDING_REQUIREMENTS = [
  'host_authority',
  'lawful_basis',
  'participant_notice',
  'minor_protection',
  'retention',
  'caption_or_transcript',
  'provider_controls',
  'emergency_stop',
] as const;
export type RecordingRequirement = (typeof RECORDING_REQUIREMENTS)[number];

export interface RecordingAuthorizationFacts {
  readonly operationEnabled: boolean;
  readonly hostAuthorityCurrent: boolean;
  readonly lawful_basis_ref?: string | null;
  readonly notice_ref?: string | null;
  /** Required only when the derived audience contains a minor. */
  readonly audienceHasMinor: boolean;
  readonly minor_protection_ref?: string | null;
  readonly retention_ref?: string | null;
  readonly caption_ref?: string | null;
  readonly provider_controls_ref?: string | null;
  readonly emergency_stop_ref?: string | null;
  readonly withdrawn_at?: Date | null;
}

export interface RecordingVerdict {
  readonly allowed: boolean;
  readonly operation_disabled: boolean;
  readonly withdrawn: boolean;
  readonly missing: readonly RecordingRequirement[];
}

/** Recording is off by default; each requirement independently blocks it. */
export function evaluateRecordingStart(
  facts: RecordingAuthorizationFacts | null,
): RecordingVerdict {
  if (!facts) {
    return {
      allowed: false,
      operation_disabled: true,
      withdrawn: false,
      missing: [...RECORDING_REQUIREMENTS],
    };
  }
  const withdrawn = facts.withdrawn_at instanceof Date;
  const missing: RecordingRequirement[] = [];
  if (!facts.hostAuthorityCurrent) missing.push('host_authority');
  if (!present(facts.lawful_basis_ref) || withdrawn)
    missing.push('lawful_basis');
  if (!present(facts.notice_ref)) missing.push('participant_notice');
  if (facts.audienceHasMinor && !present(facts.minor_protection_ref)) {
    missing.push('minor_protection');
  }
  if (!present(facts.retention_ref)) missing.push('retention');
  if (!present(facts.caption_ref)) missing.push('caption_or_transcript');
  if (!present(facts.provider_controls_ref)) missing.push('provider_controls');
  if (!present(facts.emergency_stop_ref)) missing.push('emergency_stop');
  return {
    allowed: facts.operationEnabled && missing.length === 0,
    operation_disabled: !facts.operationEnabled,
    withdrawn,
    missing,
  };
}

export type RecordingState =
  'recording' | 'stopped' | 'emergency_stopped' | 'quarantined' | 'released';

export type RecordingEvent =
  | 'stop'
  | 'emergency_stop'
  | 'consent_withdrawn'
  | 'host_authority_lost'
  | 'bytes_accepted'
  | 'publish';

/**
 * The recording state machine. Withdrawal and lost host authority are an
 * emergency stop; accepted bytes always enter quarantine; only a quarantined
 * recording may be released, and only by the publication flow. `null` means
 * the transition is refused.
 */
export function nextRecordingState(
  state: RecordingState,
  event: RecordingEvent,
): RecordingState | null {
  switch (event) {
    case 'stop':
      return state === 'recording' ? 'stopped' : null;
    case 'emergency_stop':
    case 'consent_withdrawn':
    case 'host_authority_lost':
      return state === 'recording' ? 'emergency_stopped' : null;
    case 'bytes_accepted':
      return state === 'stopped' || state === 'emergency_stopped'
        ? 'quarantined'
        : null;
    case 'publish':
      return state === 'quarantined' ? 'released' : null;
  }
}

/** A withdrawn grant blocks publication of what it covered. */
export function mayPublishRecording(facts: {
  readonly state: RecordingState;
  readonly authorizationWithdrawn: boolean;
}): boolean {
  return facts.state === 'quarantined' && !facts.authorizationWithdrawn;
}

/** A learner's absence never creates a recording-access grant. */
export function recordingAccessFromAbsence(_facts: {
  readonly wasAbsent: boolean;
}): false {
  return false;
}

// ------------------------------------- FR-005: opaque-identity contract

/** Keys that may never carry a value in a course or timetable row. */
export const FORBIDDEN_PROVIDER_KEYS: readonly string[] = [
  'join_url',
  'joinurl',
  'meeting_url',
  'meetingurl',
  'start_url',
  'host_url',
  'join_password',
  'meeting_password',
  'password',
  'passcode',
  'pwd',
  'host_key',
  'recording_url',
  'recordingurl',
  'download_url',
  'play_url',
  'storage_url',
  'signed_url',
];

const SECRET_QUERY_PARAMS = [
  'pwd',
  'passcode',
  'password',
  'token',
  'tk',
  'access_token',
  'sig',
  'signature',
  'x-amz-signature',
  'x-goog-signature',
  'se',
  'sv',
];

export interface ContractViolation {
  readonly path: string;
  readonly reason: 'forbidden_key' | 'secret_url';
}

const normalizeKey = (key: string): string =>
  key.toLowerCase().replace(/-/g, '_');

function isSecretBearingUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.username || url.password) return true;
  for (const name of url.searchParams.keys()) {
    if (SECRET_QUERY_PARAMS.includes(name.toLowerCase())) return true;
  }
  return false;
}

/**
 * FR-005 / US-72.5. Returns every path in a course or timetable record that
 * carries a join secret or a raw recording/storage URL. Opaque identities pass.
 */
export function findProviderSecretViolations(
  record: unknown,
  path = '$',
  depth = 0,
): ContractViolation[] {
  if (depth > 16 || record === null || record === undefined) return [];
  if (typeof record === 'string') {
    return isSecretBearingUrl(record) ? [{ path, reason: 'secret_url' }] : [];
  }
  if (Array.isArray(record)) {
    return record.flatMap((item, index) =>
      findProviderSecretViolations(item, `${path}[${index}]`, depth + 1),
    );
  }
  if (typeof record !== 'object' || record instanceof Date) return [];
  const violations: ContractViolation[] = [];
  for (const [key, value] of Object.entries(
    record as Record<string, unknown>,
  )) {
    const childPath = `${path}.${key}`;
    const carriesValue =
      value !== null &&
      value !== undefined &&
      !(typeof value === 'string' && value.trim() === '');
    if (carriesValue && FORBIDDEN_PROVIDER_KEYS.includes(normalizeKey(key))) {
      violations.push({ path: childPath, reason: 'forbidden_key' });
      continue;
    }
    violations.push(
      ...findProviderSecretViolations(value, childPath, depth + 1),
    );
  }
  return violations;
}

/** An opaque provider identity: an id, never a locator or a secret. */
export function isOpaqueProviderIdentity(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    /^[A-Za-z0-9_:-]{8,128}$/.test(value) &&
    !value.includes('//')
  );
}

// ----------------------------------------------------------- primitives

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function constantTimeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) {
    // Compare against itself so the timing does not depend on where they differ.
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}
