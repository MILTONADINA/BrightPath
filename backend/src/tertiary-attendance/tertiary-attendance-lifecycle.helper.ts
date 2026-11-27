import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-005: course-session lifecycle. Transitions come from the approved session policy
 * (never a hard-coded status string or an illustrative session-type enum); an absent
 * policy allows nothing. Correcting a completed or cancelled session appends a new
 * version that preserves every prior version and its provenance.
 */
export const SESSION_STATES = [
  'draft',
  'published',
  'completed',
  'cancelled',
  'corrected',
] as const;
export type SessionState = (typeof SESSION_STATES)[number];

export type SessionTransitionPolicy = Readonly<
  Partial<Record<SessionState, readonly SessionState[]>>
>;

export interface TransitionVerdict {
  allowed: boolean;
  code: ErrorCode | null;
}

export function sessionTransition(
  policy: SessionTransitionPolicy | null | undefined,
  from: string,
  to: string,
): TransitionVerdict {
  const known = (s: string): s is SessionState =>
    (SESSION_STATES as readonly string[]).includes(s);
  const ok =
    known(from) &&
    known(to) &&
    (policy?.[from] ?? []).includes(to) &&
    from !== to;
  return {
    allowed: ok,
    code: ok ? null : ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID,
  };
}

export interface SessionVersion {
  sessionId: string;
  version: number;
  state: SessionState;
  supersedesVersion: number | null;
  changedBy: string;
  reason: string | null;
  changedAtIso: string;
}

export interface CorrectionRequest {
  actorId: string;
  reason: string;
  toState: SessionState;
  nowIso: string;
}

/** Append-only history: returns the full list with the new version added. */
export function correctSession(
  policy: SessionTransitionPolicy | null | undefined,
  history: readonly SessionVersion[],
  req: CorrectionRequest,
): { history: SessionVersion[]; verdict: TransitionVerdict } {
  const current = history.reduce<SessionVersion | null>(
    (a, v) => (a === null || v.version > a.version ? v : a),
    null,
  );
  if (!current || req.reason.trim() === '') {
    return {
      history: [...history],
      verdict: {
        allowed: false,
        code: ErrorCode.TERTIARY_ATTENDANCE_TRANSITION_INVALID,
      },
    };
  }
  const verdict = sessionTransition(policy, current.state, req.toState);
  if (!verdict.allowed) return { history: [...history], verdict };
  const next: SessionVersion = {
    sessionId: current.sessionId,
    version: current.version + 1,
    state: req.toState,
    supersedesVersion: current.version,
    changedBy: req.actorId,
    reason: req.reason,
    changedAtIso: req.nowIso,
  };
  return { history: [...history, next], verdict };
}
