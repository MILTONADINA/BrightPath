/**
 * Retrying ONE transient throttle refusal (HTTP 429).
 *
 * The backend registers three throttler tiers named `short`, `medium` and
 * `long` (backend/src/common/guards/throttler-tiers.helper.ts), and
 * @nestjs/throttler names its headers per tier. A short-tier refusal therefore
 * carries `Retry-After-short`, never a plain `Retry-After`; a client that only
 * reads the plain header waits its own guess instead of the seconds the server
 * stated. Every tier spelling is accepted here, case-insensitively, plus the
 * fetch `Headers` and AxiosHeaders shapes.
 *
 * `retryOnceWhenThrottled` repeats the SAME call exactly once, after the
 * stated wait, and then surfaces whatever the second answer is. Callers must
 * only wrap a request that is safe to repeat (one server effect bound to one
 * idempotent intent): a request that may already have committed must not be
 * re-sent on a throttle answer.
 */

/** A 429 without a usable Retry-After is retried after one short window. */
export const DEFAULT_THROTTLE_RETRY_MS = 1000;
/** The short tier's window is 1 s; a longer server wait is not cut short. */
export const MAX_THROTTLE_RETRY_MS = 4000;

const RETRY_AFTER_NAMES = [
  'retry-after',
  'retry-after-short',
  'retry-after-medium',
  'retry-after-long',
] as const;

interface HttpLikeError {
  status?: unknown;
  retryAfter?: unknown;
  response?: { status?: unknown; headers?: unknown };
}

function headerValue(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== 'object') return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === 'function') {
    const value = (getter as (key: string) => unknown).call(headers, name);
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
  }
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (key.toLowerCase() === name && typeof value === 'string' && value.trim() !== '') {
      return value.trim();
    }
  }
  return null;
}

/** The server-stated wait from any tier's Retry-After header, if present. */
export function retryAfterHeaderOf(headers: unknown): string | null {
  for (const name of RETRY_AFTER_NAMES) {
    const value = headerValue(headers, name);
    if (value !== null) return value;
  }
  return null;
}

/** ms to wait before retrying a 429 once; null when it must not be retried. */
export function throttleRetryDelayMs(
  error: unknown,
  nowMs: number = Date.now(),
): number | null {
  if (typeof error !== 'object' || error === null) return null;
  const http = error as HttpLikeError;
  if ((http.response?.status ?? http.status) !== 429) return null;
  const header =
    retryAfterHeaderOf(http.response?.headers) ??
    (typeof http.retryAfter === 'string' && http.retryAfter.trim() !== ''
      ? http.retryAfter.trim()
      : null);
  if (header === null) return DEFAULT_THROTTLE_RETRY_MS;
  const seconds = Number(header);
  const at = Date.parse(header);
  const delay = Number.isFinite(seconds)
    ? seconds * 1000
    : Number.isNaN(at)
      ? DEFAULT_THROTTLE_RETRY_MS
      : at - nowMs;
  return delay > MAX_THROTTLE_RETRY_MS ? null : Math.max(0, delay);
}

/** One 429 is retried once after the server-stated wait; nothing more. */
export async function retryOnceWhenThrottled<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    const delay = throttleRetryDelayMs(error);
    if (delay === null) throw error;
    await new Promise((resolve) => setTimeout(resolve, delay));
    return load();
  }
}
