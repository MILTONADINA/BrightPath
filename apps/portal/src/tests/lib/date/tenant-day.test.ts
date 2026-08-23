import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  calendarDayDistance,
  isPastDueDay,
  tenantToday,
  tenantWallClockTime,
} from '@/lib/date/tenant-day';

/**
 * `invoices.due_date` and `library_borrowings.due_date` are `@db.Date`, so they
 * arrive as UTC midnight — "2026-08-21T00:00:00.000Z". `new Date(due) < new Date()`
 * therefore flips to "Overdue" the instant UTC rolls over: 03:00 in Nairobi,
 * 01:00 in Lagos. Every tenant east of UTC saw rows due TODAY painted red for
 * the whole local working day, disagreeing with the server's own rule
 * (`due_date: { lt: startOfTenantLocalDay(...) }`).
 */
describe('isPastDueDay', () => {
  const TODAY = '2026-08-21';

  it('REGRESSION: a row due TODAY is not past due', () => {
    expect(isPastDueDay('2026-08-21T00:00:00.000Z', TODAY)).toBe(false);
    // The bare form some endpoints emit must behave identically.
    expect(isPastDueDay('2026-08-21', TODAY)).toBe(false);
  });

  it('a row due yesterday is past due', () => {
    expect(isPastDueDay('2026-08-20T00:00:00.000Z', TODAY)).toBe(true);
  });

  it('a row due tomorrow is not past due', () => {
    expect(isPastDueDay('2026-08-22T00:00:00.000Z', TODAY)).toBe(false);
  });

  it('treats a missing or malformed due date as not past due — a missing due date is not a debt', () => {
    expect(isPastDueDay(null, TODAY)).toBe(false);
    expect(isPastDueDay(undefined, TODAY)).toBe(false);
    expect(isPastDueDay('', TODAY)).toBe(false);
    expect(isPastDueDay('2026-08', TODAY)).toBe(false);
    expect(isPastDueDay(new Date('2020-01-01'), TODAY)).toBe(false);
  });

  it('crosses the year boundary lexically, not numerically', () => {
    expect(isPastDueDay('2025-12-31T00:00:00.000Z', '2026-01-01')).toBe(true);
    expect(isPastDueDay('2026-01-01T00:00:00.000Z', '2025-12-31')).toBe(false);
  });
});

describe('tenantToday', () => {
  afterEach(() => vi.useRealTimers());

  it("REGRESSION: uses the TENANT's calendar day, not UTC's", () => {
    // 21:00 UTC on the 20th is already the 21st in Nairobi (UTC+3).
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-20T21:00:00.000Z'));
    expect(tenantToday('Africa/Nairobi')).toBe('2026-08-21');
    expect(tenantToday('UTC')).toBe('2026-08-20');
    // …and west of UTC it is still the 20th.
    expect(tenantToday('America/New_York')).toBe('2026-08-20');
  });

  it('accepts the already-resolved instant used by the matching wall-clock write', () => {
    const instant = new Date('2026-08-21T22:30:00.000Z');
    expect(tenantToday('Africa/Nairobi', instant)).toBe('2026-08-22');
  });

  it('falls back to UTC rather than throwing on an unknown zone', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-20T21:00:00.000Z'));
    expect(tenantToday('Not/AZone')).toBe('2026-08-20');
  });

  /**
   * The whole-day window the old `new Date(due) < new Date()` got wrong: at
   * 00:30 UTC a Nairobi tenant is 03:30 INTO the due date, so nothing due that
   * day is overdue yet.
   */
  it('REGRESSION: an invoice due today is not overdue at 00:30 UTC in Nairobi', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-21T00:30:00.000Z'));
    const due = '2026-08-21T00:00:00.000Z';
    // The instant comparison the pages used to make:
    expect(new Date(due) < new Date()).toBe(true);
    // The calendar comparison they make now:
    expect(isPastDueDay(due, tenantToday('Africa/Nairobi'))).toBe(false);
  });
});

describe('tenantWallClockTime', () => {
  it('formats the same instant in the tenant zone, not the device zone', () => {
    const instant = new Date('2026-08-21T22:30:45.000Z');
    expect(tenantWallClockTime('Africa/Nairobi', instant)).toBe('01:30:45');
    expect(tenantWallClockTime('UTC', instant)).toBe('22:30:45');
  });

  it('falls back to UTC for an unknown zone', () => {
    const instant = new Date('2026-08-21T22:30:45.000Z');
    expect(tenantWallClockTime('Not/AZone', instant)).toBe('22:30:45');
  });
});

describe('calendarDayDistance', () => {
  it('R121-35 / INV-TIME-001: counts tenant calendar days, not elapsed browser milliseconds', () => {
    expect(calendarDayDistance('2026-03-07T00:00:00.000Z', '2026-03-09')).toBe(2);
    expect(calendarDayDistance('2026-08-20', '2026-08-21')).toBe(1);
  });

  it('crosses month, leap-day, and year boundaries', () => {
    expect(calendarDayDistance('2024-02-28', '2024-03-01')).toBe(2);
    expect(calendarDayDistance('2025-12-31', '2026-01-01')).toBe(1);
  });

  it('returns zero for malformed calendar-day wire values', () => {
    expect(calendarDayDistance(null, '2026-08-21')).toBe(0);
    expect(calendarDayDistance('2026-02-30', '2026-03-01')).toBe(0);
    expect(calendarDayDistance('not-a-day', '2026-03-01')).toBe(0);
  });
});
