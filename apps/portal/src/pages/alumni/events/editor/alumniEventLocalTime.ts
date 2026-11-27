// School-local wall-clock helpers for the feature 46 editor. They mirror
// backend/src/alumni/alumni-event-local-time.helper.ts so the editor can warn
// early, but the server remains the authority: its 422 `interval_code` is what
// the editor shows after a save or publish. A gap or an overlap is never
// resolved by guessing; the creator must choose a time that happens once.

export type LocalTimeCode =
  | 'local_time_missing'
  | 'local_time_date_only'
  | 'local_time_invalid'
  | 'local_time_dst_gap'
  | 'local_time_dst_overlap'
  | 'local_interval_not_increasing'
  | 'timezone_invalid';

export type LocalInstantCheck = { ok: true; utc: Date } | { ok: false; code: LocalTimeCode };

const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const LOCAL_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export function isIanaTimezone(timezone: string | null | undefined): timezone is string {
  if (!timezone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/** "Africa/Nairobi (EAT)": the zone name plus its short label at `at`. */
export function zoneLabel(timezone: string, at: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, timeZoneName: 'short' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value;
    return part ? `${timezone} (${part})` : timezone;
  } catch {
    return timezone;
  }
}

/** Join a date input and a time input into the DTO's local value. */
export function joinLocal(date: string, time: string): string {
  if (!date) return '';
  return time ? `${date}T${time}` : date;
}

export function splitLocal(value: string | null | undefined): { date: string; time: string } {
  if (!value) return { date: '', time: '' };
  const [date, time = ''] = value.split('T');
  return { date, time: time.slice(0, 5) };
}

function offsetAt(timezone: string, epochMs: number): number {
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
  const value = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? NaN);
  const wall = Date.UTC(
    value('year'),
    value('month') - 1,
    value('day'),
    value('hour'),
    value('minute'),
    value('second'),
  );
  return wall - Math.floor(epochMs / 1000) * 1000;
}

/** Resolve one school-local wall clock to its single UTC instant, or say why not. */
export function checkLocalWallClock(local: string, timezone: string | null | undefined): LocalInstantCheck {
  if (!local) return { ok: false, code: 'local_time_missing' };
  if (LOCAL_DATE_ONLY.test(local)) return { ok: false, code: 'local_time_date_only' };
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
  const instants = [
    ...new Set(
      [...offsets].map((o) => wall - o).filter((instant) => offsetAt(timezone, instant) === wall - instant),
    ),
  ];
  if (instants.length === 0) return { ok: false, code: 'local_time_dst_gap' };
  if (instants.length > 1) return { ok: false, code: 'local_time_dst_overlap' };
  return { ok: true, utc: new Date(instants[0]) };
}

/** First local-time problem of an interval, or null when both ends resolve in order. */
export function intervalProblem(
  localStart: string,
  localEnd: string,
  timezone: string | null | undefined,
): LocalTimeCode | null {
  const start = checkLocalWallClock(localStart, timezone);
  if (!start.ok) return start.code;
  const end = checkLocalWallClock(localEnd, timezone);
  if (!end.ok) return end.code;
  return end.utc.getTime() > start.utc.getTime() ? null : 'local_interval_not_increasing';
}

/** A school-local wall clock as an ISO instant, or null when it is not exactly one instant. */
export function localWallToUtcIso(local: string, timezone: string | null | undefined): string | null {
  const result = checkLocalWallClock(local, timezone);
  return result.ok ? result.utc.toISOString() : null;
}

/** The school-local `YYYY-MM-DDTHH:mm` of a server instant. */
export function utcToLocalWall(instant: string | null | undefined, timezone: string): string {
  if (!instant) return '';
  const date = new Date(instant);
  if (Number.isNaN(date.getTime()) || !isIanaTimezone(timezone)) return '';
  return date.toLocaleString('sv-SE', { timeZone: timezone, hourCycle: 'h23' }).replace(' ', 'T').slice(0, 16);
}
