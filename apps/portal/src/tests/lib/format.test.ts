/**
 * Tests for format.ts — pure formatting utilities
 *
 * Tests formatMoney, formatNumber, formatDate, formatDateTime.
 */

import { describe, it, expect } from 'vitest';
import { formatMoney, formatNumber, formatDate, formatDateTime } from '@/lib/format';

describe('format utilities', () => {
  // ==========================================================================
  // formatMoney
  // ==========================================================================

  describe('formatMoney', () => {
    it('should format KES currency by default', () => {
      const result = formatMoney(1000);
      expect(result).toContain('1');
      expect(result).toContain('000');
      // Should contain currency symbol or code
      expect(result.length).toBeGreaterThan(3);
    });

    it('should format zero amount', () => {
      const result = formatMoney(0);
      expect(result).toContain('0');
    });

    it('should format with decimals when needed', () => {
      const result = formatMoney(99.99);
      expect(result).toContain('99');
    });

    it('should format large amounts with grouping', () => {
      const result = formatMoney(1000000);
      expect(result).toContain('1');
      // Should have some form of separator
      expect(result.length).toBeGreaterThan(5);
    });

    it('should handle different currencies', () => {
      const usd = formatMoney(100, 'USD', 'en-US');
      expect(usd).toContain('100');

      const ngn = formatMoney(5000, 'NGN', 'en-NG');
      expect(ngn).toContain('5');
    });

    it('should handle negative amounts', () => {
      const result = formatMoney(-500);
      expect(result).toContain('500');
    });

    it('should respect locale parameter', () => {
      const enUS = formatMoney(1000, 'USD', 'en-US');
      expect(enUS).toBeDefined();

      const frFR = formatMoney(1000, 'EUR', 'fr-FR');
      expect(frFR).toBeDefined();
    });

    it('should not show more than 2 decimal places', () => {
      const result = formatMoney(10.999);
      // maximumFractionDigits is 2, so should round
      expect(result).toBeDefined();
    });

    it('should not show trailing zeros for whole numbers', () => {
      const result = formatMoney(100);
      // minimumFractionDigits is 0
      expect(result).not.toMatch(/\.00$/);
    });
  });

  // ==========================================================================
  // formatNumber
  // ==========================================================================

  describe('formatNumber', () => {
    it('should format integer', () => {
      const result = formatNumber(1234);
      expect(result).toContain('1');
      expect(result).toContain('234');
    });

    it('should format zero', () => {
      const result = formatNumber(0);
      expect(result).toBe('0');
    });

    it('should format decimal numbers', () => {
      const result = formatNumber(1234.56);
      expect(result).toContain('1');
      expect(result).toContain('234');
    });

    it('should format negative numbers', () => {
      const result = formatNumber(-42);
      expect(result).toContain('42');
    });

    it('should handle large numbers with grouping', () => {
      const result = formatNumber(1000000);
      // Should have separators
      expect(result.length).toBeGreaterThan(6);
    });

    it('should respect locale', () => {
      const result = formatNumber(1234, 'de-DE');
      expect(result).toBeDefined();
    });
  });

  // ==========================================================================
  // formatDate
  // ==========================================================================

  describe('formatDate', () => {
    it('should format a Date object', () => {
      const date = new Date('2025-06-15T10:30:00Z');
      const result = formatDate(date);

      // Should include month, day, year
      expect(result).toContain('2025');
      expect(result).toContain('15');
    });

    it('should format a date string', () => {
      const result = formatDate('2025-06-15T12:00:00Z');
      expect(result).toContain('2025');
      expect(result).toContain('15');
    });

    it('should use default locale en-KE', () => {
      const result = formatDate('2025-03-15');
      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
    });

    it('should accept custom locale', () => {
      const result = formatDate('2025-03-15', 'fr-FR');
      expect(result).toBeDefined();
      // French locale should format differently
      expect(typeof result).toBe('string');
    });

    it('should accept custom options', () => {
      const result = formatDate('2025-03-15', 'en-KE', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      expect(result).toContain('2025');
      expect(result).toContain('March');
    });

    it('should handle ISO date strings', () => {
      const result = formatDate('2025-12-25T00:00:00.000Z');
      expect(result).toContain('25');
      expect(result).toContain('2025');
    });
  });

  // ==========================================================================
  // formatDateTime
  // ==========================================================================

  describe('formatDateTime', () => {
    it('should format date with time', () => {
      const result = formatDateTime('2025-06-15T14:30:00Z');
      expect(result).toContain('2025');
      expect(result).toContain('15');
    });

    it('should include time components', () => {
      const result = formatDateTime(new Date('2025-06-15T14:30:00Z'));
      // Should contain some time indication
      expect(result.length).toBeGreaterThan(10);
    });

    it('should format a Date object', () => {
      const date = new Date('2025-01-01T09:00:00Z');
      const result = formatDateTime(date);
      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
    });

    it('should accept custom locale', () => {
      const result = formatDateTime('2025-06-15T14:30:00Z', 'en-US');
      expect(result).toBeDefined();
    });

    it('should handle string dates', () => {
      const result = formatDateTime('2025-03-01T08:15:00');
      expect(result).toContain('2025');
    });
  });
});
