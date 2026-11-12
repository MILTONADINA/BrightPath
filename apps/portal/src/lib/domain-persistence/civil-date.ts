/**
 * Feature 14, US-14.2 / FR-005 (BP-BLUEPRINT-0033-001): civil dates and instants.
 *
 * A civil date is the stored `YYYY-MM-DD` text of a `@db.Date` column. It is
 * a day on the school calendar, not a moment, so it is shown unchanged on any
 * device: it is never passed through `new Date(text)` and the device timezone
 * is never consulted. An instant is a moment that carries an explicit offset;
 * its school civil day comes from the school's IANA zone (DST aware), never
 * from the device.
 *
 * Mirrors `readCivilDate` / `isOffsetInstant` / `schoolCivilDay` in
 * `backend/src/common/graph-domain-persistence-policy-helper.ts`.
 */

const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const OFFSET_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
/** How Prisma serializes a `@db.Date` column: midnight UTC of the civil day. */
const DB_DATE_INSTANT = /^(\d{4}-\d{2}-\d{2})T00:00:00(\.0+)?(Z|\+00:00)$/;

const SECOND = 1000;
const HOUR = 3600 * SECOND;

export class CivilDateError extends Error {
  readonly code: 'NOT_A_CIVIL_DATE' | 'TIME_ZONE_INVALID' | 'CIVIL_DAY_NOT_IN_ZONE';

  constructor(code: CivilDateError['code'], message: string) {
    super(message);
    this.name = 'CivilDateError';
    this.code = code;
  }
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, '0');
}

/** True for `YYYY-MM-DD` naming a real calendar day (2026-02-30 is refused). */
export function isCivilDate(value: unknown): value is string {
  if (typeof value !== 'string' || !CIVIL_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map((part) => parseInt(part, 10));
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

/**
 * A stored civil date is returned unchanged whatever the device offset. The
 * second argument exists to make that explicit at call sites and in tests.
 */
export function readCivilDate(stored: string, _deviceOffsetMinutes?: number): string {
  if (!isCivilDate(stored)) throw new CivilDateError('NOT_A_CIVIL_DATE', 'not a civil date');
  return stored;
}

/**
 * Civil day of a wire value that is either `YYYY-MM-DD` or the midnight-UTC
 * form of a `@db.Date` column. Any other instant is not a civil date: null.
 */
export function civilDateFromWire(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (isCivilDate(value)) return value;
  const match = DB_DATE_INSTANT.exec(value);
  return match && isCivilDate(match[1]) ? match[1] : null;
}

/** Lexical order is calendar order for `YYYY-MM-DD`. */
export function compareCivilDate(left: string, right: string): -1 | 0 | 1 {
  const a = readCivilDate(left);
  const b = readCivilDate(right);
  return a === b ? 0 : a < b ? -1 : 1;
}

/** An instant must carry an explicit offset (`Z` or `+03:00`). */
export function isOffsetInstant(value: unknown): value is string {
  return typeof value === 'string' && OFFSET_INSTANT.test(value) && !Number.isNaN(Date.parse(value));
}

const zoneFormatters = new Map<string, Intl.DateTimeFormat>();

function zoneFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = zoneFormatters.get(timeZone);
  if (cached) return cached;
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    throw new CivilDateError('TIME_ZONE_INVALID', 'school time zone is not a valid IANA zone');
  }
  zoneFormatters.set(timeZone, formatter);
  return formatter;
}

/** True when the runtime knows the IANA zone. An empty or unknown zone is false. */
export function isValidTimeZone(timeZone: unknown): timeZone is string {
  if (typeof timeZone !== 'string' || timeZone.trim() === '') return false;
  try {
    zoneFormatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function wallClock(instant: Date, timeZone: string): WallClock {
  if (Number.isNaN(instant.getTime())) throw new CivilDateError('NOT_A_CIVIL_DATE', 'not an instant');
  const parts = zoneFormatter(timeZone).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parseInt(parts.find((part) => part.type === type)?.value ?? '', 10);
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour') % 24,
    minute: read('minute'),
    second: read('second'),
  };
}

/** The school civil day of an instant, in the school's IANA zone (DST aware). */
export function schoolCivilDay(instant: Date, schoolTimeZone: string): string {
  const wall = wallClock(instant, schoolTimeZone);
  return `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}`;
}

/** Offset of the school zone from UTC at that instant, in minutes east of UTC. */
export function schoolUtcOffsetMinutes(instant: Date, schoolTimeZone: string): number {
  const wall = wallClock(instant, schoolTimeZone);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  const wholeSecond = Math.floor(instant.getTime() / SECOND) * SECOND;
  return Math.round((asUtc - wholeSecond) / (60 * SECOND));
}

/**
 * The instant written as school wall time with its explicit offset, for
 * example `2026-11-10T00:00:00+03:00` (whole seconds). When a zone's offset
 * cannot be written as `+HH:MM` the UTC form is returned, which is still an
 * explicit offset.
 */
export function formatSchoolInstant(instant: Date, schoolTimeZone: string): string {
  const wall = wallClock(instant, schoolTimeZone);
  const offset = schoolUtcOffsetMinutes(instant, schoolTimeZone);
  const sign = offset < 0 ? '-' : '+';
  const magnitude = Math.abs(offset);
  const text =
    `${pad(wall.year, 4)}-${pad(wall.month)}-${pad(wall.day)}` +
    `T${pad(wall.hour)}:${pad(wall.minute)}:${pad(wall.second)}` +
    `${sign}${pad(Math.floor(magnitude / 60))}:${pad(magnitude % 60)}`;
  const wholeSecond = Math.floor(instant.getTime() / SECOND) * SECOND;
  return Date.parse(text) === wholeSecond ? text : new Date(wholeSecond).toISOString();
}

/**
 * The first instant of a school civil day in the school's zone. Found by
 * search rather than by subtracting an offset, so a DST change at or near
 * midnight still yields the true first second of that day.
 */
export function startOfSchoolCivilDay(civilDate: string, schoolTimeZone: string): Date {
  const day = readCivilDate(civilDate);
  const [year, month, date] = day.split('-').map((part) => parseInt(part, 10));
  const utcMidnight = Date.UTC(year, month - 1, date);
  // Zone offsets lie between -12:00 and +14:00, so the day starts in this window.
  let low = utcMidnight - 15 * HOUR;
  let high = utcMidnight + 13 * HOUR;
  while (high - low > SECOND) {
    const middle = low + Math.floor((high - low) / (2 * SECOND)) * SECOND;
    if (schoolCivilDay(new Date(middle), schoolTimeZone) < day) low = middle;
    else high = middle;
  }
  const start = new Date(high);
  if (schoolCivilDay(start, schoolTimeZone) !== day) {
    throw new CivilDateError('CIVIL_DAY_NOT_IN_ZONE', 'that day does not exist in the school time zone');
  }
  return start;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/**
 * Long English label for a civil date, for example `10 November 2026`. Built
 * from the stored text alone, so every device shows the same day.
 */
export function civilDateLabel(stored: string): string {
  const [year, month, day] = readCivilDate(stored).split('-');
  return `${parseInt(day, 10)} ${MONTHS[parseInt(month, 10) - 1]} ${year}`;
}

/** School civil day of an offset-bearing instant string; null when it is not one. */
export function schoolCivilDayOfInstant(value: unknown, schoolTimeZone: string): string | null {
  if (!isOffsetInstant(value) || !isValidTimeZone(schoolTimeZone)) return null;
  return schoolCivilDay(new Date(value), schoolTimeZone);
}
