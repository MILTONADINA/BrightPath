/**
 * Mark a refusal raised before the request's first write: the idempotency
 * interceptor releases the key, so the same request runs once the cause is
 * gone. Never mark an error of the write itself or of anything after it.
 */
export function beforeAnyWrite<E extends Error>(error: E): E {
  return Object.assign(error, { provenNoEffect: true as const });
}
