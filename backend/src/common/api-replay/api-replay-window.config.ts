/**
 * BPB-API-REPLAY FR-008 / US-56.3 — the replay window as a NAMED configuration
 * value, never an invented constant.
 *
 * Decision O-56-1 (DECIDED-PENDING-EVIDENCE, 2026-10-09): the window is a named
 * configuration value whose floor equals today's 24 h idempotency horizon. A
 * configured value below the floor is not admitted. Retention of the semantic
 * identity must be STRICTLY longer than the window; it has no decided value, so
 * an absent retention admits no retention decision (cleanup refused and the
 * intent primitive refuses to reserve — the operation stays disabled).
 */
import { retentionVerdict } from '../graph-api-replay-policy-helper';

/** O-56-1 floor: today's idempotency horizon (24 h), not a chosen window. */
export const API_REPLAY_WINDOW_FLOOR_MS = 24 * 60 * 60 * 1000;
export const API_REPLAY_WINDOW_ENV = 'BP_API_REPLAY_WINDOW_MS';
export const API_REPLAY_RETENTION_ENV = 'BP_API_REPLAY_RETENTION_MS';

export interface ApiReplayAdmittedConfig {
  /** Admitted maximum client, offline and provider replay window. */
  readonly maxReplayWindowMs?: number;
  /** Admitted retention of the semantic identity (> window), if configured. */
  readonly retentionMs?: number;
  /** Why the configuration is not fully admitted, when it is not. */
  readonly refusal?:
    | 'WINDOW_BELOW_FLOOR'
    | 'WINDOW_INVALID'
    | 'RETENTION_NOT_CONFIGURED'
    | 'RETENTION_NOT_BEYOND_WINDOW';
}

function parseMs(raw: string | undefined): number | null | undefined {
  if (raw === undefined || raw.trim() === '') return undefined;
  if (!/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw.trim());
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Reads and admits the named configuration; pure over the given environment. */
export function loadApiReplayConfig(
  env: Readonly<Record<string, string | undefined>>,
): ApiReplayAdmittedConfig {
  const window = parseMs(env[API_REPLAY_WINDOW_ENV]);
  if (window === null) return { refusal: 'WINDOW_INVALID' };
  const maxReplayWindowMs = window ?? API_REPLAY_WINDOW_FLOOR_MS;
  if (maxReplayWindowMs < API_REPLAY_WINDOW_FLOOR_MS) {
    return { refusal: 'WINDOW_BELOW_FLOOR' };
  }
  const retention = parseMs(env[API_REPLAY_RETENTION_ENV]);
  if (retention === undefined || retention === null) {
    return { maxReplayWindowMs, refusal: 'RETENTION_NOT_CONFIGURED' };
  }
  const verdict = retentionVerdict(
    { maxReplayWindowMs },
    retention,
    new Date(0),
  );
  if (!verdict.ok) {
    return { maxReplayWindowMs, refusal: 'RETENTION_NOT_BEYOND_WINDOW' };
  }
  return { maxReplayWindowMs, retentionMs: retention };
}

/** retain_until for an identity last used at `lastUse` (database time). */
export function retainUntilFor(
  cfg: ApiReplayAdmittedConfig,
  lastUse: Date,
): Date | null {
  if (cfg.refusal || cfg.retentionMs === undefined) return null;
  return new Date(lastUse.getTime() + cfg.retentionMs);
}
