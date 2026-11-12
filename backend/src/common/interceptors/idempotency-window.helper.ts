/**
 * BPB-API-REPLAY FR-008 / US-56.3 — the replay horizon of the legacy shared
 * IdempotencyInterceptor, taken from the NAMED admitted configuration.
 *
 * The interceptor used to hold every row for a hard-coded 24 h constant and to
 * take over a COMPLETED row once that constant lapsed (a silent second effect).
 * Decision O-56-1 makes the replay window a named configuration value whose
 * floor is today's 24 h horizon; the retention of the semantic identity must be
 * strictly longer than the window and has no decided value. So:
 *  - the window and retention come only from loadApiReplayConfig(env);
 *  - an unadmitted configuration fails CLOSED with
 *    IDEMPOTENCY.WINDOW.NOT_CONFIGURED (no fallback constant is ever invented);
 *  - expires_at (the replay lease) = last use + window, and
 *    retain_until (identity retention) = last use + retention > window;
 *  - a key whose replay window has passed while its identity is still retained
 *    is refused with IDEMPOTENCY.REQUEST.STALE: it needs a fresh key/intent and
 *    never executes a second effect.
 */
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  type ApiReplayAdmittedConfig,
  loadApiReplayConfig,
} from '../api-replay/api-replay-window.config';

export interface IdempotencyHorizon {
  /** Admitted maximum replay window (>= the O-56-1 24 h floor). */
  readonly windowMs: number;
  /** Admitted identity retention, strictly longer than the window. */
  readonly retentionMs: number;
}

export interface IdempotencyHorizonDates {
  /** Replay lease: identical replays inside it return the stored outcome. */
  readonly expiresAt: Date;
  /** Identity retention: the reaper never deletes the row at or before it. */
  readonly retainUntil: Date;
}

/** Admits the horizon from an already-loaded configuration, or refuses. */
export function horizonFromConfig(
  cfg: ApiReplayAdmittedConfig,
): IdempotencyHorizon {
  const windowMs = cfg.maxReplayWindowMs;
  const retentionMs = cfg.retentionMs;
  if (
    cfg.refusal !== undefined ||
    windowMs === undefined ||
    retentionMs === undefined ||
    !(retentionMs > windowMs)
  ) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED,
      'This request cannot be accepted safely right now: the replay window is not configured.',
      cfg.refusal ? { reason: cfg.refusal } : undefined,
    );
  }
  return { windowMs, retentionMs };
}

/**
 * Reads the named configuration (pure over `env`) and admits the horizon.
 * Throws DomainException IDEMPOTENCY.WINDOW.NOT_CONFIGURED when unadmitted.
 */
export function resolveIdempotencyHorizon(
  env: Readonly<Record<string, string | undefined>> = process.env,
): IdempotencyHorizon {
  return horizonFromConfig(loadApiReplayConfig(env));
}

/** Lease and retention for an identity last used at `nowMs`. */
export function horizonDates(
  horizon: IdempotencyHorizon,
  nowMs: number = Date.now(),
): IdempotencyHorizonDates {
  return {
    expiresAt: new Date(nowMs + horizon.windowMs),
    retainUntil: new Date(nowMs + horizon.retentionMs),
  };
}

/**
 * The typed refusal for a key whose replay window has passed: the identity is
 * still retained, so the old request is refused rather than re-executed.
 */
export function staleIdempotencyKey(): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_REQUEST_STALE,
    'This idempotency key was already used and its replay window has passed. Start a new request with a new key.',
  );
}
