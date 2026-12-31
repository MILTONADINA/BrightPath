/**
 * Runs the part of a request that comes BEFORE its first write: checks, reads and the building of
 * the row. Whatever it refuses wrote nothing, so the error releases the Idempotency-Key and the same
 * intent can run again once the cause is gone (see proven-no-effect-conflict.exception.ts).
 * Never put a write, a provider call or an event into `work`.
 */
export async function beforeWrite<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (typeof error === 'object' && error !== null)
      Object.assign(error, { provenNoEffect: true });
    throw error;
  }
}
