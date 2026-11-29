/**
 * Called by a sync write once the record-dependent authorization of its
 * table has admitted the caller for the target, and before any answer that
 * depends on whether that target exists (the base-version answers of
 * POST /sync/intents: SYNC.BASE_VERSION.REQUIRED / .STALE). An unauthorized
 * caller is therefore refused alike for an existing and a fresh id; only an
 * authorized caller learns that a record exists. Paths with no such answer
 * (the legacy record routes, conflict resolution) pass the no-op default.
 */
export type SyncTargetAdmitted = () => Promise<void>;

export const NO_TARGET_ANSWER: SyncTargetAdmitted = () => Promise.resolve();
