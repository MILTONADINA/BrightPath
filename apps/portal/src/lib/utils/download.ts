/** Compatibility imports; native export effects live in the sole export owner. */
export {
  downloadFile,
  downloadBlob,
  downloadText,
  downloadJSON,
} from '@/lib/exports/portal-export';

/**
 * The day part of a DOWNLOAD FILENAME (INV-TIME-001).
 *
 * A filename label is not a school day, a due day or a reporting day: it only
 * has to be stable and readable on the user's disk, and it is never compared,
 * bucketed or sent to the server. Keeping the single allowed derivation of a
 * day from the current clock here lets the invariant scan forbid every other
 * one — a real calendar day must come from tenantToday(locale.timezone).
 */
export function downloadDayLabel(instant: Date = new Date()): string {
  return instant.toISOString().slice(0, 10); // justified: download filename label, not a calendar day
}
