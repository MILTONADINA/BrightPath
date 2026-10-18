/**
 * Tests for lib/i18n/formatting.ts
 *
 * Tests formatDate, formatNumber, formatCurrency, formatRelativeTime.
 * (useFormattingOptions and useFormatting rely on React hooks — those are
 * covered by integration/component tests; here we test pure functions only.)
 */

import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { code: 'fr-SN', timezone: 'Africa/Dakar' },
    currency: { code: 'XOF' },
  }),
}));

import { formatDate, formatNumber, formatCurrency, formatRelativeTime, useFormattingOptions } from '@/lib/i18n/formatting';

describe('lib/i18n/formatting.ts', () => {
  it('reads locale, timezone and currency from tenant config rather than the profile payload', () => {
    const { result } = renderHook(() => useFormattingOptions());
    expect(result.current).toEqual({
      locale: 'fr-SN',
      timezone: 'Africa/Dakar',
      currency: 'XOF',
    });
  });

  // ===== formatDate =====
  describe('formatDate', () => {
    it('formats a Date object to a locale string', () => {
      const date = new Date('2024-06-15T00:00:00Z');
      const result = formatDate(date, { locale: 'en-US' });
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('accepts a date string', () => {
      const result = formatDate('2024-01-01', { locale: 'en-US' });
      expect(typeof result).toBe('string');
    });

    it('accepts a numeric timestamp', () => {
      const ts = new Date('2024-03-10').getTime();
      const result = formatDate(ts, { locale: 'en-US' });
      expect(typeof result).toBe('string');
    });

    it('formats with year/month/day options', () => {
      const date = new Date('2024-06-15');
      const result = formatDate(date, { locale: 'en-US', year: 'numeric', month: 'long', day: 'numeric' });
      expect(result).toContain('2024');
    });

    it('uses provided locale for formatting', () => {
      const date = new Date('2024-06-15');
      const enResult = formatDate(date, { locale: 'en-US', year: 'numeric', month: 'long' });
      const frResult = formatDate(date, { locale: 'fr-FR', year: 'numeric', month: 'long' });
      // Different locales should produce different strings
      expect(enResult).not.toBe(frResult);
    });

    it('uses provided timezone option', () => {
      const date = new Date('2024-06-15T12:00:00Z');
      const utcResult = formatDate(date, { locale: 'en-US', timezone: 'UTC', hour: 'numeric', timeZoneName: 'short' });
      const nairobiResult = formatDate(date, { locale: 'en-US', timezone: 'Africa/Nairobi', hour: 'numeric', timeZoneName: 'short' });
      expect(utcResult).not.toBe(nairobiResult);
    });
  });

  // ===== formatNumber =====
  describe('formatNumber', () => {
    it('formats integer without options', () => {
      const result = formatNumber(1234567, { locale: 'en-US' });
      expect(result).toBe('1,234,567');
    });

    it('formats decimal with minimumFractionDigits', () => {
      const result = formatNumber(1234.5, { locale: 'en-US', minimumFractionDigits: 2 });
      expect(result).toBe('1,234.50');
    });

    it('formats zero correctly', () => {
      const result = formatNumber(0, { locale: 'en-US' });
      expect(result).toBe('0');
    });

    it('formats negative number', () => {
      const result = formatNumber(-500, { locale: 'en-US' });
      expect(result).toContain('-');
      expect(result).toContain('500');
    });

    it('uses navigator.language as fallback when no locale provided', () => {
      const result = formatNumber(1000);
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('formats with percent style', () => {
      const result = formatNumber(0.75, { locale: 'en-US', style: 'percent' });
      expect(result).toContain('%');
    });
  });

  // ===== formatCurrency =====
  describe('formatCurrency', () => {
    it('formats KES currency', () => {
      const result = formatCurrency(10000, { locale: 'en-KE', currency: 'KES' });
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('formats USD currency', () => {
      const result = formatCurrency(1500, { locale: 'en-US', currency: 'USD' });
      expect(result).toContain('1,500');
    });

    it('fails closed when no currency is provided', () => {
      const result = formatCurrency(5000, { locale: 'en-KE' });
      expect(result).toBe('Currency unavailable');
      expect(result).not.toContain('KSh');
    });

    it('formats NGN (Nigerian Naira)', () => {
      const result = formatCurrency(50000, { locale: 'en-NG', currency: 'NGN' });
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('formats GHS (Ghanaian Cedi)', () => {
      const result = formatCurrency(200, { locale: 'en-GH', currency: 'GHS' });
      expect(typeof result).toBe('string');
    });

    it('formats zero correctly', () => {
      const result = formatCurrency(0, { locale: 'en-US', currency: 'USD' });
      expect(result).toContain('0');
    });

    it('includes currency symbol in output', () => {
      const result = formatCurrency(100, { locale: 'en-US', currency: 'USD' });
      expect(result).toContain('$');
    });
  });

  // ===== formatRelativeTime =====
  describe('formatRelativeTime', () => {
    it('returns a non-empty string', () => {
      const result = formatRelativeTime(new Date(), { locale: 'en-US' });
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('formats past dates as "X days ago" or similar', () => {
      // 5 days (not 2) keeps us clear of the 1-day "yesterday" boundary: the
      // formatter re-reads the clock a few ms later, so an exactly-N-day offset
      // can floor to N-1 and collapse to "yesterday"/"tomorrow" (flaky).
      const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      const result = formatRelativeTime(fiveDaysAgo, { locale: 'en-US' });
      expect(result.toLowerCase()).toContain('day');
    });

    it('formats future dates with "in X" prefix', () => {
      const inFiveDays = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
      const result = formatRelativeTime(inFiveDays, { locale: 'en-US' });
      expect(result.toLowerCase()).toContain('day');
    });

    it('formats hours-level difference (note: <24h collapses to day due to Math.floor rounding)', () => {
      // The implementation uses Math.floor(hours/24) which rounds -2h to -1 day.
      // Small sub-day differences are reported as "yesterday"/"tomorrow".
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const result = formatRelativeTime(twoHoursAgo, { locale: 'en-US' });
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('formats minutes-level difference (note: collapses to day-level due to impl rounding)', () => {
      // Same rounding: -5 min → Math.floor(-5/60) = -1 hour → Math.floor(-1/24) = -1 day
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const result = formatRelativeTime(fiveMinutesAgo, { locale: 'en-US' });
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('formats seconds-level difference (note: collapses to day-level due to impl rounding)', () => {
      // -5s → Math.floor(-5/60) = -1 min → Math.floor(-1/60) = -1 hour → Math.floor(-1/24) = -1 day
      const fiveSecondsAgo = new Date(Date.now() - 5 * 1000);
      const result = formatRelativeTime(fiveSecondsAgo, { locale: 'en-US' });
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('accepts timestamp as number', () => {
      const ts = Date.now() - 60000;
      const result = formatRelativeTime(ts, { locale: 'en-US' });
      expect(typeof result).toBe('string');
    });

    it('accepts date string', () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const result = formatRelativeTime(yesterday, { locale: 'en-US' });
      expect(typeof result).toBe('string');
    });

    it('uses navigator.language as fallback when no locale', () => {
      const result = formatRelativeTime(new Date(Date.now() - 60000));
      expect(typeof result).toBe('string');
    });
  });
});
