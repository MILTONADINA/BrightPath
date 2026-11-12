/**
 * Signal retention (feature 08 US-08.4, FR-004, BP-BLUEPRINT-0157-R01-AC-001).
 * Pure. Each event's expiry comes from the retention its approved inventory
 * selected for its data class (`retention_days`, 1..400), never from a fixed
 * default. An inventory without a valid retention admits no event, and an
 * expired event is never read back as evidence.
 */
export const MIN_RETENTION_DAYS = 1;
export const MAX_RETENTION_DAYS = 400;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Expiry instant for an event observed at `observedAt`, or null when the retention is invalid. */
export function signalExpiresAt(
  observedAt: Date,
  retentionDays: unknown,
): Date | null {
  if (
    typeof retentionDays !== 'number' ||
    !Number.isSafeInteger(retentionDays) ||
    retentionDays < MIN_RETENTION_DAYS ||
    retentionDays > MAX_RETENTION_DAYS ||
    Number.isNaN(observedAt.getTime())
  ) {
    return null;
  }
  return new Date(observedAt.getTime() + retentionDays * DAY_MS);
}

/** Prisma predicate that keeps only events still inside their retention. */
export function unexpiredSignalWhere(now: Date) {
  return { expires_at: { gt: now } };
}
