import { Logger } from '@nestjs/common';
import type { LmsQuizPublishReason } from '../common/graph-lms-quiz-journey-policy-helper';

/**
 * BPB-LMS-QUIZ-JOURNEY production signals (spec "Security, Privacy & Offline", "Observability &
 * Operations", SC-006). Each signal is one structured, redacted log line in the same shape as
 * `recordTransportSignal`: a fixed message, a signal name and low-cardinality dimensions.
 *
 * Redaction is by construction, not by scrubbing: every emitter takes typed arguments and builds
 * its payload from an allowlist. Identifiers must be UUIDs (anything else becomes `invalid`),
 * reason dimensions must be members of a closed set (anything else becomes `other`) and numbers
 * are finite integers. No answer, response body, learner name, question text, token or tenant
 * identifier is ever a parameter, so none can reach a signal.
 *
 * OPS-ALERTING GAP (same as transport): these are structured log lines, not exported metrics.
 * "Oldest unreconciled submit" and the per-version conflict count are aggregations the alerting
 * stack computes from these samples. Thresholds and on-call routes are profile values set in the
 * runbook before activation; none is defined here.
 */

const logger = new Logger('LmsQuizJourneySignals');

export const LMS_QUIZ_SIGNAL_MESSAGE = 'LMS_QUIZ_SIGNAL';

export type LmsQuizSignalName =
  | 'answer_save_gap'
  | 'attempt_deadline_conflict'
  | 'quiz_submission_indeterminate_age'
  | 'quiz_publication_refused'
  | 'attempt_clock_offset'
  | 'lms_quiz_authorization_denied';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const LMS_DEADLINE_CONFLICT_REASONS = [
  'save_after_deadline',
  'submit_after_deadline',
  'extension_after_deadline',
  'concurrent_change',
] as const;
export type LmsDeadlineConflictReason =
  (typeof LMS_DEADLINE_CONFLICT_REASONS)[number];

export const LMS_INDETERMINATE_PHASES = ['observed', 'reconciled'] as const;
export type LmsIndeterminatePhase = (typeof LMS_INDETERMINATE_PHASES)[number];

export const LMS_CLOCK_SOURCES = ['monotonic_elapsed', 'wall_clock'] as const;
export type LmsClockSource = (typeof LMS_CLOCK_SOURCES)[number];

export const LMS_PUBLISH_REASON_CLASSES = [
  'accessibility',
  'policy',
  'window',
  'authority',
  'cohort',
  'mode',
] as const;

export const LMS_DENIAL_OPERATIONS = [
  'lms.attempt.start',
  'lms.attempt.read',
  'lms.attempt.answer',
  'lms.attempt.submit',
  'lms.quiz.staff',
] as const;
export type LmsDenialOperation = (typeof LMS_DENIAL_OPERATIONS)[number];

export const LMS_DENIAL_REASONS = [
  'RELATIONSHIP_NOT_CURRENT',
  'NOT_IN_COHORT',
  'VERSION_MISMATCH',
  'WINDOW_NOT_OPEN',
  'WINDOW_CLOSED',
  'ALLOWANCE_EXHAUSTED',
  'ACTIVE_ATTEMPT_EXISTS',
  'NOT_ATTEMPT_OWNER',
  'CAPABILITY_MISSING',
  'ASSIGNMENT_STALE',
] as const;

function opaqueId(value: string): string {
  return UUID.test(value) ? value.toLowerCase() : 'invalid';
}

function member<T extends string>(
  allowed: readonly T[],
  value: string,
): T | 'other' {
  return (allowed as readonly string[]).includes(value)
    ? (value as T)
    : 'other';
}

function wholeNumber(value: number): number {
  return Number.isFinite(value) ? Math.round(value) : 0;
}

function emit(
  signal: LmsQuizSignalName,
  dimensions: Record<string, string | number>,
): void {
  logger.log(
    JSON.stringify({ message: LMS_QUIZ_SIGNAL_MESSAGE, signal, ...dimensions }),
  );
}

/** Acknowledged versus expected sequence: how many saves the client must resend. */
export function signalAnswerSaveGap(
  attemptId: string,
  acknowledged: number,
  received: number,
): void {
  emit('answer_save_gap', {
    attempt_id: opaqueId(attemptId),
    acknowledged_sequence: wholeNumber(acknowledged),
    gap: Math.max(0, wholeNumber(received) - wholeNumber(acknowledged) - 1),
  });
}

/** A request met an attempt whose authoritative deadline or row changed under it. */
export function signalDeadlineConflict(
  publicationId: string,
  attemptId: string,
  reason: LmsDeadlineConflictReason,
): void {
  emit('attempt_deadline_conflict', {
    publication_id: opaqueId(publicationId),
    attempt_id: opaqueId(attemptId),
    reason: member(LMS_DEADLINE_CONFLICT_REASONS, reason),
  });
}

/**
 * Age (seconds past the authoritative deadline) of an attempt that is still not final: a submit
 * whose outcome is unreconciled. Emitted when observed and when staff reconcile it.
 */
export function signalIndeterminateAge(
  attemptId: string,
  deadline: Date,
  serverNow: Date,
  phase: LmsIndeterminatePhase,
): void {
  emit('quiz_submission_indeterminate_age', {
    attempt_id: opaqueId(attemptId),
    age_seconds: Math.max(
      0,
      Math.floor((serverNow.getTime() - deadline.getTime()) / 1000),
    ),
    phase: member(LMS_INDETERMINATE_PHASES, phase),
  });
}

/** Refusal counts by reason class only: no question id, policy ref or detail text. */
export function signalPublicationRefused(
  reasons: readonly LmsQuizPublishReason[],
): void {
  const counts: Record<string, number> = {};
  for (const reason of reasons) {
    const key = `refused_${member(LMS_PUBLISH_REASON_CLASSES, reason.class)}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  emit('quiz_publication_refused', counts);
}

/**
 * Server minus client clock offset, aggregate only: no attempt, learner or publication id is
 * attached, so a sample can never be joined back to a person.
 */
export function signalClockOffset(
  serverMs: number,
  clientMs: number,
  source: LmsClockSource,
): void {
  emit('attempt_clock_offset', {
    offset_ms: wholeNumber(serverMs - clientMs),
    source: member(LMS_CLOCK_SOURCES, source),
  });
}

/** Authorization denial without protected identifiers or payloads (CLAUDE.md rule 8). */
export function signalAuthorizationDenied(
  operation: LmsDenialOperation,
  reason: string,
): void {
  emit('lms_quiz_authorization_denied', {
    operation: member(LMS_DENIAL_OPERATIONS, operation),
    reason: member(LMS_DENIAL_REASONS, reason),
  });
}

interface LmsSignalAttempt {
  id: string;
  publication_id: string;
  status: string;
  server_deadline_at: Date;
}

function pastDeadlineAndOpen(
  attempt: LmsSignalAttempt,
  serverNow: Date,
): boolean {
  return (
    attempt.status === 'in_progress' &&
    serverNow.getTime() >= attempt.server_deadline_at.getTime()
  );
}

/** Emits the indeterminate age when an attempt is past its deadline yet still not final. */
export function signalIfIndeterminate(
  attempt: LmsSignalAttempt,
  serverNow: Date,
  phase: LmsIndeterminatePhase,
): void {
  if (pastDeadlineAndOpen(attempt, serverNow)) {
    signalIndeterminateAge(
      attempt.id,
      attempt.server_deadline_at,
      serverNow,
      phase,
    );
  }
}

/** Emits a deadline conflict when a request reaches an open attempt after its deadline. */
export function signalIfPastDeadline(
  attempt: LmsSignalAttempt,
  serverNow: Date,
  reason: LmsDeadlineConflictReason,
): void {
  if (pastDeadlineAndOpen(attempt, serverNow)) {
    signalDeadlineConflict(attempt.publication_id, attempt.id, reason);
  }
}

/** Clock-offset sample of a save: server elapsed since server start minus client monotonic elapsed. */
export function signalSaveClockOffset(
  serverStartedAt: Date,
  serverNow: Date,
  clientElapsedMs: number | undefined,
): void {
  if (clientElapsedMs === undefined) return;
  signalClockOffset(
    serverNow.getTime() - serverStartedAt.getTime(),
    clientElapsedMs,
    'monotonic_elapsed',
  );
}

/** Clock-offset sample of a submit: server now minus the client-reported wall-clock instant. */
export function signalSubmitClockOffset(
  serverNow: Date,
  clientReportedAt: string | undefined,
): void {
  const client =
    clientReportedAt === undefined ? Number.NaN : Date.parse(clientReportedAt);
  if (Number.isFinite(client))
    signalClockOffset(serverNow.getTime(), client, 'wall_clock');
}
