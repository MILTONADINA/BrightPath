import { describe, it, expect, afterEach, vi } from 'vitest';
import { isOverdue, overdueLoans, tenantToday } from '@/pages/library/overdue';

/**
 * `library_borrowings.due_date` is `@db.Date`, so it arrives as
 * "2026-08-21T00:00:00.000Z". `new Date(due_date) < new Date()` therefore made
 * a loan due TODAY read as overdue from 00:00 UTC — 03:00 local in Nairobi — so
 * for essentially the whole due day the dashboard showed a red "Overdue: 1"
 * while the server-filtered /library/overdue list was empty. Two surfaces
 * contradicting each other about the same loan.
 */
describe('isOverdue', () => {
  const TODAY = '2026-08-21';

  it('REGRESSION: a loan due TODAY is not overdue', () => {
    expect(isOverdue({ due_date: '2026-08-21T00:00:00.000Z' }, TODAY)).toBe(false);
  });

  it('a loan due yesterday is overdue', () => {
    expect(isOverdue({ due_date: '2026-08-20T00:00:00.000Z' }, TODAY)).toBe(true);
  });

  it('a returned loan is never overdue, however late', () => {
    expect(
      isOverdue(
        { due_date: '2020-01-01T00:00:00.000Z', returned_date: '2026-01-01' },
        TODAY,
      ),
    ).toBe(false);
  });

  it('a loan due tomorrow is not overdue', () => {
    expect(isOverdue({ due_date: '2026-08-22T00:00:00.000Z' }, TODAY)).toBe(false);
  });

  it('treats a missing or malformed due date as not overdue', () => {
    expect(isOverdue({}, TODAY)).toBe(false);
    expect(isOverdue({ due_date: null }, TODAY)).toBe(false);
    expect(isOverdue({ due_date: 'x' }, TODAY)).toBe(false);
  });
});

describe('overdueLoans', () => {
  it('keeps only the genuinely overdue rows', () => {
    const rows = [
      { id: 'a', due_date: '2026-08-20T00:00:00.000Z' },
      { id: 'b', due_date: '2026-08-21T00:00:00.000Z' },
      { id: 'c', due_date: '2026-08-19T00:00:00.000Z', returned_date: '2026-08-19' },
    ];
    expect(overdueLoans(rows, '2026-08-21').map((r) => r.id)).toEqual(['a']);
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

  it('falls back to UTC rather than throwing on an unknown zone', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-20T21:00:00.000Z'));
    expect(tenantToday('Not/AZone')).toBe('2026-08-20');
  });
});
