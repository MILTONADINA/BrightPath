/**
 * Harness pacing for a throttled READ (HTTP 429), never for a sign-in POST.
 *
 * The password login route skips the throttler tiers and its durable budget is given back on success
 * (INV-SEC-123), so a sign-in that answers 200 is spent once. The reads that follow it (the BFF session status,
 * /auth/roles, the profile read) keep the per-principal tiers of throttler-tiers.helper.ts (5 per 1 s, 30 per
 * 10 s, 120 per 60 s) and answer 429 when a fast journey bursts. INV-SEC-197: a 429 never ends or refuses a
 * session, so the harness waits out the stated wait and re-reads on the SAME session; it never signs in again to
 * get around a throttle and it never raises a limit.
 */
const MIN_PAUSE_MS = 1_500;
const MAX_PAUSE_MS = 15_000;
const STEP_MS = 1_000;

/** Milliseconds to wait before re-reading after `attempt` (0-based) throttled answers; honours Retry-After. */
export function throttlePauseMs(retryAfter: string | null | undefined, attempt: number): number {
  const seconds = retryAfter === null || retryAfter === undefined ? Number.NaN : Number(retryAfter);
  const stated = Number.isFinite(seconds) && seconds >= 0 ? seconds * 1_000 : MIN_PAUSE_MS;
  return Math.min(MAX_PAUSE_MS, Math.max(MIN_PAUSE_MS, stated) + attempt * STEP_MS);
}

/** Re-reads allowed after the first throttled answer before the journey reports the throttle itself. */
export const THROTTLE_REREADS = 3;
