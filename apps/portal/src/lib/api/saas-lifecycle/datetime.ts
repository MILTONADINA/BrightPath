/**
 * Feature 93 date handling (Accessibility: "dates with timezone and offset").
 * Instants are shown in the school profile timezone with the IANA name and
 * the numeric UTC offset; user-picked wall times are converted to an ISO 8601
 * instant with an explicit offset before they are sent.
 */

import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

const FALLBACK_TZ = 'UTC';

export function safeTimeZone(timeZone: string | null | undefined): string {
  if (!timeZone) return FALLBACK_TZ;
  try {
    new Intl.DateTimeFormat('en', { timeZone }).format(0);
    return timeZone;
  } catch {
    return FALLBACK_TZ;
  }
}

/** "12 Nov 2026, 14:00 (Africa/Nairobi, UTC+03:00)"; null when unparseable. */
export function formatInstantWithZone(
  iso: string | null | undefined,
  timeZone: string | null | undefined,
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const tz = safeTimeZone(timeZone);
  const local = formatInTimeZone(date, tz, 'd MMM yyyy, HH:mm');
  const offset = formatInTimeZone(date, tz, 'xxx');
  return `${local} (${tz}, UTC${offset})`;
}

/** Machine-readable value for <time dateTime>. */
export function isoWithOffset(iso: string, timeZone: string | null | undefined): string {
  return formatInTimeZone(new Date(iso), safeTimeZone(timeZone), "yyyy-MM-dd'T'HH:mm:ssxxx");
}

/**
 * Convert an <input type="datetime-local"> value ("2026-12-01T09:00"), read
 * as a wall time in `timeZone`, to an ISO instant with that zone's offset.
 */
export function wallTimeToIsoWithOffset(
  wallTime: string,
  timeZone: string | null | undefined,
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(wallTime)) return null;
  const tz = safeTimeZone(timeZone);
  const instant = fromZonedTime(wallTime, tz);
  if (Number.isNaN(instant.getTime())) return null;
  return formatInTimeZone(instant, tz, "yyyy-MM-dd'T'HH:mm:ssxxx");
}

/** Inverse of the above, for pre-filling a datetime-local input. */
export function isoToWallTime(iso: string, timeZone: string | null | undefined): string {
  return formatInTimeZone(new Date(iso), safeTimeZone(timeZone), "yyyy-MM-dd'T'HH:mm");
}
