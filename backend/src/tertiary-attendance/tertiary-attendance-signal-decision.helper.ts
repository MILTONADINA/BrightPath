import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-006 / US-85.5: attendance decisions are separate from capture signals and keep an
 * explicit `unmarked` state. A signal is retained as evidence only; it never writes the
 * decision, never silently replaces unmarked with present and never exposes clinical
 * remarks. A record with the wrong roster, policy, base or operation identity, or one
 * that substitutes client capture time for server receipt time, is rejected without
 * changing the aggregate.
 */
export const DECISION_STATES = [
  'unmarked',
  'present',
  'absent',
  'late',
  'excused',
] as const;
export type DecisionState = (typeof DECISION_STATES)[number];

export interface CaptureSignal {
  method: 'manual' | 'qr' | 'nfc' | 'biometric';
  learnerId: string;
  sessionId: string;
}

/** A signal is evidence only: it can never become a decision on its own. */
export function signalMayBecomeDecision(_signal: CaptureSignal): false {
  return false;
}

export interface AggregateState {
  sessionId: string;
  rosterVersion: number;
  policyVersion: number;
  baseVersion: number;
  decisions: Readonly<Record<string, DecisionState>>;
  committedIntentIds: readonly string[];
}

export interface RecordSubmission {
  sessionId: string;
  intentId: string;
  rosterVersion: number;
  policyVersion: number;
  baseVersion: number;
  learnerId: string;
  state: DecisionState;
  /** Device-claimed time; retained as provenance, never authoritative. */
  clientCapturedAtIso: string;
  /** Must be absent: receipt time is set by the server only. */
  receivedAtIso?: string;
}

export type RecordVerdict =
  | { accepted: true; next: AggregateState }
  | {
      accepted: false;
      code: ErrorCode | string;
      reason: string;
      next: AggregateState;
    };

export function evaluateRecord(
  agg: AggregateState,
  rosterLearnerIds: readonly string[],
  sub: RecordSubmission,
): RecordVerdict {
  const reject = (code: ErrorCode | string, reason: string): RecordVerdict => ({
    accepted: false,
    code,
    reason,
    next: agg,
  });
  if (sub.sessionId !== agg.sessionId) {
    return reject(
      ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
      'session_mismatch',
    );
  }
  if (sub.receivedAtIso !== undefined) {
    return reject(
      ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
      'client_receipt_time',
    );
  }
  if (
    sub.rosterVersion !== agg.rosterVersion ||
    !rosterLearnerIds.includes(sub.learnerId)
  ) {
    return reject(
      ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE,
      'roster_mismatch',
    );
  }
  if (sub.policyVersion !== agg.policyVersion) {
    return reject(
      ErrorCode.TERTIARY_ATTENDANCE_POLICY_STALE,
      'policy_mismatch',
    );
  }
  if (sub.baseVersion !== agg.baseVersion) {
    return reject(
      ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
      'base_mismatch',
    );
  }
  if (
    sub.intentId.trim() === '' ||
    agg.committedIntentIds.includes(sub.intentId)
  ) {
    return reject(
      ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
      'operation_identity',
    );
  }
  if (!(DECISION_STATES as readonly string[]).includes(sub.state)) {
    return reject(
      ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
      'state_unknown',
    );
  }
  // An explicit stored decision is sealed, including an explicitly committed
  // unmarked state. Only the reasoned, append-only correction path may replace it.
  if (Object.prototype.hasOwnProperty.call(agg.decisions, sub.learnerId)) {
    return reject(
      ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
      'sealed_record_requires_correction',
    );
  }
  return {
    accepted: true,
    next: {
      ...agg,
      baseVersion: agg.baseVersion + 1,
      decisions: { ...agg.decisions, [sub.learnerId]: sub.state },
      committedIntentIds: [...agg.committedIntentIds, sub.intentId],
    },
  };
}

/** Roster view: anyone without a deliberate decision is explicitly unmarked. */
export function decisionFor(
  agg: AggregateState,
  learnerId: string,
): DecisionState {
  return agg.decisions[learnerId] ?? 'unmarked';
}

/** Remark exposure: clinical remarks need the separate sensitive-field authorisation. */
export function remarkVisible(
  purpose: string,
  viewerMayReadSensitive: boolean,
): boolean {
  if (purpose === 'clinical') return viewerMayReadSensitive;
  return true;
}
