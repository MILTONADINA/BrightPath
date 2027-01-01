/**
 * The record inside a stored answer. The response interceptor runs inside the
 * idempotency interceptor, so the application stores the whole
 * `{ success, data }` envelope; a handler called without it stores the record.
 * A replay view reads ids from here and still returns the stored answer itself.
 */
export function storedAnswer(cached: unknown): unknown {
  return cached &&
    typeof cached === 'object' &&
    'success' in cached &&
    'data' in cached
    ? cached.data
    : cached;
}
