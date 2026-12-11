/**
 * INV-SEC-197: a throttled (429) session status read is never a session verdict.
 *
 * The status read is retried a bounded number of times with jittered exponential
 * backoff, never sooner than the server-stated wait (any tier's Retry-After, read by
 * lib/api/throttle-retry.ts). A server wait longer than the inline cap is not cut
 * short: the read stops retrying and the caller shows the busy state instead. Only
 * a 401 (or another explicit session answer) ends a session; a 429 never does.
 */
import { throttleRetryDelayMs } from '@/lib/api/throttle-retry';

/** Retries after the first throttled answer (so at most four reads). */
export const STATUS_THROTTLE_RETRIES = 3;
/** First backoff step; doubled per attempt, never below the server-stated wait. */
export const STATUS_BACKOFF_BASE_MS = 250;
/** Jitter adds up to this fraction of the wait, so parallel tabs do not retry in step. */
export const STATUS_JITTER_FRACTION = 0.5;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** ms to wait before retry `attempt` (0-based) of a throttled read; null when it must not be retried inline. */
export function statusRetryDelayMs(response: Response, attempt: number): number | null {
  const stated = throttleRetryDelayMs({
    status: 429,
    response: { status: 429, headers: response.headers },
  });
  if (stated === null) return null;
  const wait = Math.max(stated, STATUS_BACKOFF_BASE_MS * 2 ** attempt);
  return Math.round(wait * (1 + STATUS_JITTER_FRACTION * Math.random()));
}

/** One status read, repeated while it answers 429, within the bounds above. */
export async function readStatusWithRetry(read: () => Promise<Response>): Promise<Response> {
  let response = await read();
  for (
    let attempt = 0;
    response.status === 429 && attempt < STATUS_THROTTLE_RETRIES;
    attempt += 1
  ) {
    const delay = statusRetryDelayMs(response, attempt);
    if (delay === null) break;
    await sleep(delay);
    response = await read();
  }
  return response;
}
