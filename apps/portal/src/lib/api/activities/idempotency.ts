/**
 * Session create, cancel and attendance are effectful POSTs: the backend refuses
 * them without an Idempotency-Key and replays the stored outcome for a repeat
 * of the same key (INV-CONC-002). One key identifies one logical user action.
 */
export function activityIdempotencyConfig(operationKey: string = crypto.randomUUID()) {
  return { headers: { 'Idempotency-Key': operationKey } };
}
