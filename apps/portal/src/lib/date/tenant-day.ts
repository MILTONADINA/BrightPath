/**
 * "Has the DUE DAY passed?" — answered in the TENANT's zone, never the
 * browser's and never UTC's.
 *
 * WHY this exists as its own module: `@db.Date` columns (invoices.due_date,
 * library_borrowings.due_date, …) are CALENDAR DAYS, and Prisma serialises them
 * as UTC midnight — "2026-08-21T00:00:00.000Z". Comparing that instant to
 * `new Date()` marks a row due TODAY as overdue from 00:00 UTC onwards, i.e.
 * from 03:00 local in Nairobi and 01:00 in Lagos — so for essentially the whole
 * working day the UI painted rows red that the server does not consider overdue
 * at all. The server's canonical rule is
 * `due_date: { lt: await startOfTenantLocalDay(prisma, tenantId) }`
 * (backend/src/finance/finance-dashboard.service.ts:43-46): STRICTLY BEFORE the
 * start of the tenant's local day, so today is never overdue.
 *
 * It is NOT enough to anchor at the viewer's local midnight
 * (`lib/calendar-date-compare.ts` does that, for rendering): a bursar checking
 * a Nairobi school's ledger from London must see the same overdue set the
 * Nairobi backend computed. The tenant's `locale.timezone`
 * (`useTenantConfig().locale.timezone`) is the only zone that agrees with the
 * server.
 *
 * Rendering a `@db.Date` is a different job — use `lib/db-calendar-date.ts`.
 */

/** `YYYY-MM-DD` in the tenant's own zone. */
export function tenantToday(timezone?: string, instant: Date = new Date()): string {
  try {
    // en-CA formats as YYYY-MM-DD, which sorts and compares lexically.
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(instant);
  } catch {
    // An unknown zone must not take the page down; fall back to UTC.
    return instant.toISOString().slice(0, 10);
  }
}

/** `HH:mm:ss` for the same instant in the tenant's own zone. */
export function tenantWallClockTime(
  timezone?: string,
  instant: Date = new Date(),
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || undefined,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(instant);
    const value = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '00';
    return `${value('hour')}:${value('minute')}:${value('second')}`;
  } catch {
    return instant.toISOString().slice(11, 19);
  }
}

/**
 * True only once the due DAY is strictly in the past for `today`
 * (`tenantToday(...)`). A row due today is NOT overdue — that is the whole
 * point, and it matches `due_date: { lt: startOfTenantLocalDay }`.
 *
 * Accepts either wire form of a `@db.Date`: the bare "2026-08-21" some
 * endpoints emit, or Prisma's "2026-08-21T00:00:00.000Z". Both begin with the
 * same 10 lexically-comparable characters. Anything else (null, a Date object,
 * a truncated string) is treated as "not overdue" rather than guessed at — a
 * missing due date is not a debt.
 */
export function isPastDueDay(due: unknown, today: string): boolean {
  if (typeof due !== 'string' || due.length < 10) return false;
  return due.slice(0, 10) < today;
}

const MILLIS_PER_DAY = 86_400_000;

/** Shift a YYYY-MM-DD calendar label without consulting the browser timezone. */
export function shiftCalendarDay(day: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match || !Number.isInteger(deltaDays) || Number(match[1]) < 1) {
    throw new Error('Invalid calendar day');
  }
  const millis = calendarDayMillis(match[1], match[2], match[3]);
  if (new Date(millis).toISOString().slice(0, 10) !== day) {
    throw new Error('Invalid calendar day');
  }
  return new Date(millis + deltaDays * MILLIS_PER_DAY).toISOString().slice(0, 10);
}

/** UTC midnight for a calendar day; setUTCFullYear keeps years 0-99 (Date.UTC maps them to 1900s). */
function calendarDayMillis(year: string, month: string, day: string): number {
  const date = new Date(0);
  date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  return date.getTime();
}

/**
 * Whole calendar days from `fromDay` to `toDay`, independent of DST and the
 * browser's clock/zone. R121-35 / INV-TIME-001: `@db.Date` values describe
 * tenant calendar days, so elapsed milliseconds between parsed instants must
 * never decide overdue-day buckets. Invalid wire values conservatively return
 * zero instead of manufacturing an overdue duration.
 */
export function calendarDayDistance(fromDay: unknown, toDay: unknown): number {
  const ordinal = (value: unknown): number | null => {
    if (typeof value !== 'string') return null;
    const day = value.slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    if (!match || Number(match[1]) < 1) return null;
    const millis = calendarDayMillis(match[1], match[2], match[3]);
    if (new Date(millis).toISOString().slice(0, 10) !== day) return null;
    return millis / MILLIS_PER_DAY;
  };

  const from = ordinal(fromDay);
  const to = ordinal(toDay);
  return from === null || to === null ? 0 : to - from;
}
