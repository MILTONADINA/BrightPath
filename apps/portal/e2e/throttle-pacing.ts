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
// The long tier is a full minute. A valid 28–60 s Retry-After is a wait,
// not a reason to abandon the current session and sign in again.
const MAX_PAUSE_MS = 60_000;
const STEP_MS = 1_000;

export type ThrottleWait =
  | { retry: true; waitMs: number }
  | { retry: false; waitMs: number; message: string };

/**
 * Whether to re-read after `attempt` (0-based) throttled answers, and how long to wait first. Honours Retry-After.
 * A stated wait above the inline cap is NEVER truncated (pressing a retry before the server allows it is a
 * premature retry): the result is an explicit no-retry that names the wait, and the caller fails visibly.
 */
export function throttleWait(retryAfter: string | null | undefined, attempt: number): ThrottleWait {
  const seconds = retryAfter === null || retryAfter === undefined ? Number.NaN : Number(retryAfter);
  const stated = Number.isFinite(seconds) && seconds >= 0 ? seconds * 1_000 : MIN_PAUSE_MS;
  if (stated > MAX_PAUSE_MS) {
    return {
      retry: false,
      waitMs: stated,
      message: `the server asked for a ${Math.round(stated / 1_000)} s wait, above the ${MAX_PAUSE_MS / 1_000} s inline cap; not retrying`,
    };
  }
  return { retry: true, waitMs: Math.min(MAX_PAUSE_MS, Math.max(MIN_PAUSE_MS, stated) + attempt * STEP_MS) };
}

/** The failing read a shell recovery observed: its HTTP status and Retry-After header, if any. */
export interface ObservedReadFailure {
  status: number;
  retryAfter: string | null;
}

/** Shell recovery: only an observed 429 is throttling; any other or unobserved failure is never retried into a pass. */
export function recoveryWait(failure: ObservedReadFailure | null, attempt: number): ThrottleWait {
  if (failure === null) {
    return { retry: false, waitMs: 0, message: 'no failing read was observed, so the failure is not known to be a throttle; not retrying' };
  }
  if (failure.status !== 429) {
    return { retry: false, waitMs: 0, message: `the failing read answered HTTP ${failure.status}, not 429; not a throttle, not retrying` };
  }
  return throttleWait(failure.retryAfter, attempt);
}

/** Re-reads allowed after the first throttled answer before the journey reports the throttle itself. */
export const THROTTLE_REREADS = 3;

/** A list-A fixture opens a new document and its shell fans out into reads.
 * Let the preceding journey's full long-tier/aggregate window expire BEFORE
 * that navigation, rather than bursting then renewing an otherwise live session.
 * This is local stack-B harness pacing only, not a client/server policy change.
 */
export function listASessionReadPause(env: NodeJS.ProcessEnv): number {
  if (env.E2E_LIST_A_JOURNEYS !== 'true' || env.COMPOSE_PROJECT_NAME !== 'bp-v1b-20261127') return 0;
  if (new URL(env.APP_URL ?? '').origin !== 'https://bp-staging-b.localhost:19443') {
    throw new Error('list-A session pacing requires the local stack B origin');
  }
  return MAX_PAUSE_MS;
}
