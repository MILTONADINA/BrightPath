/**
 * BPB-ALUMNI-EVENT-MODEL FR-001 / US-46.1 - school-local interval resolution.
 *
 * An event carries a school-local interval (`YYYY-MM-DDTHH:mm`), the school's
 * IANA timezone and the timezone rule version. Canonical UTC instants are
 * DERIVED from those values; a date-only value, an impossible wall clock, a
 * wall clock inside a clock-change gap or overlap, or an unknown rule version
 * is ambiguous and is never resolved by guessing.
 */

export const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
export const LOCAL_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export type LocalTimeRefusal =
  | 'local_time_missing'
  | 'local_time_date_only'
  | 'local_time_invalid'
  | 'local_time_dst_gap'
  | 'local_time_dst_overlap'
  | 'local_interval_not_increasing'
  | 'timezone_invalid'
  | 'timezone_rule_version_unknown';

export type LocalInstantResult =
  | { ok: true; utc: Date }
  | { ok: false; code: LocalTimeRefusal };

export type LocalIntervalResult =
  | {
      ok: true;
      startUtc: Date;
      endUtc: Date;
      timezoneCalendarVersion: string;
    }
  | { ok: false; code: LocalTimeRefusal };

const DAY_MS = 86_400_000;

export function isIanaTimezone(timezone: string | null | undefined): boolean {
  if (!timezone || typeof timezone !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/** The IANA tzdata release bundled with this runtime, or null when unknown. */
export function timezoneRuleVersion(
  versions: Readonly<Record<string, string | undefined>> = process.versions,
): string | null {
  const tz = versions.tz;
  return typeof tz === 'string' && /^\d{4}[a-z]$/.test(tz) ? tz : null;
}

/** `gregory@iana-tzdata-<release>/<zone>`: the calendar and rule version bound to an interval. */
export function timezoneCalendarVersion(
  timezone: string,
  ruleVersion: string,
): string {
  return `gregory@iana-tzdata-${ruleVersion}/${timezone}`;
}

/** UTC offset (ms) in force in `timezone` at the instant `epochMs`. */
export function offsetAt(timezone: string, epochMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(epochMs));
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? NaN);
  const wall = Date.UTC(
    value('year'),
    value('month') - 1,
    value('day'),
    value('hour'),
    value('minute'),
    value('second'),
  );
  const flooredInstant = Math.floor(epochMs / 1000) * 1000;
  return wall - flooredInstant;
}

/**
 * Resolve one school-local wall clock to its single UTC instant. Every UTC
 * offset the zone uses within a day either side is tried; exactly one must
 * round-trip. None means a gap (the wall clock never happens), more than one
 * means an overlap (it happens twice): both are refused, never defaulted.
 */
export function resolveLocalInstant(
  local: string | null | undefined,
  timezone: string,
): LocalInstantResult {
  if (!local) return { ok: false, code: 'local_time_missing' };
  if (LOCAL_DATE_ONLY.test(local)) {
    return { ok: false, code: 'local_time_date_only' };
  }
  const match = LOCAL_DATE_TIME.exec(local);
  if (!match) return { ok: false, code: 'local_time_invalid' };
  if (!isIanaTimezone(timezone)) return { ok: false, code: 'timezone_invalid' };
  const [y, mo, d, h, mi] = match.slice(1).map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const check = new Date(wall);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== mo - 1 ||
    check.getUTCDate() !== d ||
    check.getUTCHours() !== h ||
    check.getUTCMinutes() !== mi
  ) {
    return { ok: false, code: 'local_time_invalid' };
  }
  const offsets = new Set<number>([
    offsetAt(timezone, wall - DAY_MS),
    offsetAt(timezone, wall),
    offsetAt(timezone, wall + DAY_MS),
  ]);
  const instants = [...offsets]
    .map((offset) => wall - offset)
    .filter((instant) => offsetAt(timezone, instant) === wall - instant);
  const unique = [...new Set(instants)];
  if (unique.length === 0) return { ok: false, code: 'local_time_dst_gap' };
  if (unique.length > 1) return { ok: false, code: 'local_time_dst_overlap' };
  return { ok: true, utc: new Date(unique[0]) };
}

/** Resolve a whole interval; the end must be strictly after the start. */
export function resolveLocalInterval(input: {
  localStart: string | null | undefined;
  localEnd: string | null | undefined;
  timezone: string | null | undefined;
  ruleVersion: string | null;
}): LocalIntervalResult {
  if (!input.timezone || !isIanaTimezone(input.timezone)) {
    return { ok: false, code: 'timezone_invalid' };
  }
  if (!input.ruleVersion) {
    return { ok: false, code: 'timezone_rule_version_unknown' };
  }
  const start = resolveLocalInstant(input.localStart, input.timezone);
  if (!start.ok) return start;
  const end = resolveLocalInstant(input.localEnd, input.timezone);
  if (!end.ok) return end;
  if (end.utc.getTime() <= start.utc.getTime()) {
    return { ok: false, code: 'local_interval_not_increasing' };
  }
  return {
    ok: true,
    startUtc: start.utc,
    endUtc: end.utc,
    timezoneCalendarVersion: timezoneCalendarVersion(
      input.timezone,
      input.ruleVersion,
    ),
  };
}

/** The school-local wall clock (`YYYY-MM-DDTHH:mm:ss`) of a server instant. */
export function localWallClock(instant: Date, timezone: string): string {
  return instant
    .toLocaleString('sv-SE', { timeZone: timezone, hourCycle: 'h23' })
    .replace(' ', 'T');
}
