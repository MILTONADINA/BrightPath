/**
 * School-local time handling for the withdraw effective-time picker.
 *
 * The picker value is a wall-clock time in the SCHOOL timezone (an IANA name),
 * never the browser's. It is converted to an absolute instant per concrete date
 * (so daylight-saving rules of the school apply), and a local time that does not
 * exist on that date is refused rather than shifted. No timezone is ever
 * defaulted: without one the conversion refuses.
 */
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export type SchoolTimeResult =
  | { ok: true; iso: string }
  | { ok: false; reason: "no_timezone" | "invalid" | "nonexistent_local_time" };

export function isValidTimeZone(timezone: string | null | undefined): timezone is string {
  if (!timezone) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/** `2026-11-20T09:00` in `Africa/Nairobi` -> `2026-11-20T06:00:00.000Z`. */
export function schoolLocalToIso(
  local: string,
  timezone: string | null | undefined,
): SchoolTimeResult {
  if (!isValidTimeZone(timezone)) return { ok: false, reason: "no_timezone" };
  const match = LOCAL_PATTERN.exec(local);
  if (!match) return { ok: false, reason: "invalid" };
  const instant = fromZonedTime(`${local}:00`, timezone);
  if (Number.isNaN(instant.getTime())) return { ok: false, reason: "invalid" };
  // Round-trip: a skipped local hour (spring-forward) does not map back to itself.
  const back = formatInTimeZone(instant, timezone, "yyyy-MM-dd'T'HH:mm");
  if (back !== local) return { ok: false, reason: "nonexistent_local_time" };
  return { ok: true, iso: instant.toISOString() };
}

/** Render an instant in the school timezone with the zone named, e.g. "20 Nov 2026, 09:00 (Africa/Nairobi)". */
export function formatSchoolTime(
  iso: string | null | undefined,
  timezone: string | null | undefined,
): string {
  if (!iso) return "Not recorded";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  if (!isValidTimeZone(timezone)) return `${date.toISOString()} (UTC)`;
  return `${formatInTimeZone(date, timezone, "d MMM yyyy, HH:mm")} (${timezone})`;
}
