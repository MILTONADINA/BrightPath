import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getTenantTimezone,
  toTenantTime,
  toUTC,
  formatInTenantTime,
  getTenantToday,
  getTenantTodayString,
  isInPast,
  isInFuture,
  createDatabaseDate,
  getDayBoundsUTC
} from '@/lib/timezone-utils';

describe('Timezone Utils', () => {
  describe('getTenantTimezone', () => {
    it('returns provided timezone', () => {
      expect(getTenantTimezone('America/New_York')).toBe('America/New_York');
    });

    it('falls back to system timezone when not provided', () => {
      const result = getTenantTimezone();
      expect(result).toBeTruthy();
      expect(typeof result).toBe('string');
    });
  });

  describe('toTenantTime and toUTC', () => {
    it('converts UTC to tenant time', () => {
      const utcDate = new Date('2024-01-15T12:00:00Z');
      const nyTime = toTenantTime(utcDate, 'America/New_York');

      // NY is UTC-5, so 12:00 UTC = 07:00 NY time
      expect(nyTime.getHours()).toBeLessThan(12);
    });

    it('converts tenant time to UTC', () => {
      // Create a date that represents 07:00 in NY timezone
      // In winter (Jan), NY is UTC-5, so 07:00 NY = 12:00 UTC
      const utcDate = new Date('2024-01-15T12:00:00Z');
      const nyTime = toTenantTime(utcDate, 'America/New_York'); // This gives us 07:00 NY
      const backToUTC = toUTC(nyTime, 'America/New_York');

      // Should convert back to approximately the same UTC time
      expect(Math.abs(backToUTC.getTime() - utcDate.getTime())).toBeLessThan(1000);
    });

    it('handles string dates', () => {
      const result = toTenantTime('2024-01-15T12:00:00Z', 'UTC');
      expect(result).toBeInstanceOf(Date);
    });
  });

  describe('formatInTenantTime', () => {
    it('formats date in tenant timezone', () => {
      const utcDate = new Date('2024-01-15T12:00:00Z');
      const formatted = formatInTenantTime(utcDate, 'yyyy-MM-dd HH:mm', 'UTC');

      expect(formatted).toContain('2024-01-15');
      expect(formatted).toContain('12:00');
    });
  });

  describe('getTenantToday and getTenantTodayString', () => {
    it('returns current date in tenant timezone', () => {
      const today = getTenantToday('UTC');
      expect(today).toBeInstanceOf(Date);
    });

    it('returns today as string', () => {
      const todayStr = getTenantTodayString('UTC');
      expect(todayStr).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  describe('isInPast and isInFuture', () => {
    it('correctly identifies past dates', () => {
      const pastDate = new Date('2020-01-01');
      expect(isInPast(pastDate, 'UTC')).toBe(true);
    });

    it('correctly identifies future dates', () => {
      const futureDate = new Date('2030-01-01');
      expect(isInFuture(futureDate, 'UTC')).toBe(true);
    });
  });

  describe('createDatabaseDate', () => {
    it('creates ISO string for database storage', () => {
      const date = new Date('2024-01-15T12:00:00Z');
      const result = createDatabaseDate(date, 'UTC');

      expect(result).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });

    it('uses current date when no date provided', () => {
      const result = createDatabaseDate();
      expect(result).toBeTruthy();
      expect(typeof result).toBe('string');
    });
  });

  describe('getDayBoundsUTC', () => {
    it('returns start and end of day in UTC', () => {
      const date = new Date('2024-01-15T12:00:00Z');
      const { start, end } = getDayBoundsUTC(date, 'UTC');

      expect(start).toBeInstanceOf(Date);
      expect(end).toBeInstanceOf(Date);
      expect(end.getTime()).toBeGreaterThan(start.getTime());
    });

    it('start of day has zero hours/minutes/seconds', () => {
      const date = new Date('2024-01-15T12:00:00Z');
      const { start } = getDayBoundsUTC(date, 'UTC');

      const utcStart = toTenantTime(start, 'UTC');
      expect(utcStart.getHours()).toBe(0);
      expect(utcStart.getMinutes()).toBe(0);
      expect(utcStart.getSeconds()).toBe(0);
    });
  });
});
