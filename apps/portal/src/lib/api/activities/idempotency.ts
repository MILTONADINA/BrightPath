/**
 * Session create, cancel and attendance are effectful POSTs: the backend refuses
 * them without an Idempotency-Key and replays the stored outcome for a repeat
 * of the same key (INV-CONC-002). One key identifies one logical user action,
 * so a retry of a failed or indeterminate attempt must reuse the key: it is
 * held per (route, body) until the attempt reaches a definitive outcome.
 */
const pendingKeys = new Map<string, string>();

/** A client error that proves the backend did not apply the mutation. */
function isDefinitiveRejection(error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return typeof status === 'number' && status >= 400 && status < 500 && ![408, 409, 429].includes(status);
}

export function activityIdempotencyConfig(operationKey: string) {
  return { headers: { 'Idempotency-Key': operationKey } };
}

/**
 * Run one keyed mutation. The key is stable across retries of the same
 * (route, body) and released on success or a definitive 4xx rejection; a
 * network error, 5xx, 408, 409 or 429 keeps it so the retry replays the stored
 * outcome instead of applying the mutation twice.
 */
export async function runKeyedActivityMutation<T>(
  route: string,
  body: unknown,
  send: (config: ReturnType<typeof activityIdempotencyConfig>) => Promise<T>,
): Promise<T> {
  const fingerprint = JSON.stringify([route, body]);
  const key = pendingKeys.get(fingerprint) ?? crypto.randomUUID();
  pendingKeys.set(fingerprint, key);
  try {
    const result = await send(activityIdempotencyConfig(key));
    pendingKeys.delete(fingerprint);
    return result;
  } catch (error) {
    if (isDefinitiveRejection(error)) pendingKeys.delete(fingerprint);
    throw error;
  }
}
