/**
 * Bridging a CALENDAR DAY (`YYYY-MM-DD`, what a `@db.Date` column stores and
 * what an attendance session is keyed by) and the `Date` object the MUI /
 * react-day-picker calendars hand back.
 *
 * A picker's `Date` is local midnight of the day the human clicked, so reading
 * its calendar day back in the BROWSER's zone is correct — that is the day they
 * pointed at. What is NOT correct is seeding that picker from `new Date()`:
 * "the current instant, rendered in the browser's zone" is not the school's
 * day. At 23:30 in London it is already tomorrow in Nairobi, so a London
 * administrator creating a session for a Nairobi school defaults it to
 * YESTERDAY as far as that school is concerned — and the backend's only guard
 * (`assertNotFutureTenantDay`) bounds the future direction, so a day in the
 * tenant's past sails through. Teachers then find no session for today while a
 * closed register re-opens for edit.
 *
 * `tenantToday()` (./tenant-day) answers "which day is it for the tenant"; this
 * module turns that answer into, and back out of, the picker's `Date`.
 */
import { tenantToday } from './tenant-day';

const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * The `Date` a picker uses for `day`: LOCAL midnight, so that
 * `localDateToCalendarDay` (and date-fns `format(d, 'yyyy-MM-dd')`) round-trips
 * to the same string in every zone and across DST boundaries.
 *
 * Throws on anything that is not a `YYYY-MM-DD` calendar day rather than
 * guessing — a mis-parsed day would silently become a register for the wrong
 * date.
 */
export function calendarDayToLocalDate(day: string): Date {
  const match = CALENDAR_DAY.exec(day);
  if (!match) {
    throw new Error(`Not a YYYY-MM-DD calendar day: ${JSON.stringify(day)}`);
  }
  const [, year, month, dayOfMonth] = match;
  return new Date(Number(year), Number(month) - 1, Number(dayOfMonth));
}

/**
 * The calendar day a picker's `Date` stands for, read in the browser's zone —
 * i.e. the day the human clicked. Never derived from UTC: `toISOString()` on a
 * local-midnight Date shifts the day for every zone east or west of UTC.
 */
export function localDateToCalendarDay(value: Date): string {
  const year = String(value.getFullYear()).padStart(4, '0');
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * The TENANT's current calendar day, expressed as the `Date` a picker should
 * open on. This is the honest default for "today" on any school-day form.
 */
export function tenantTodayAsLocalDate(
  timezone?: string,
  instant: Date = new Date(),
): Date {
  return calendarDayToLocalDate(tenantToday(timezone, instant));
}
