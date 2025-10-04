import { describe, it, expect } from 'vitest';
import { formatCurrency, formatDate, formatDateTime, formatPercentage } from '@/lib/formatters';

describe('Formatters', () => {
  describe('formatCurrency', () => {
    it('should format currency correctly', () => {
      expect(formatCurrency(1000)).toBe('KES 1,000.00');
      expect(formatCurrency(1234.56)).toBe('KES 1,234.56');
      expect(formatCurrency(0)).toBe('KES 0.00');
    });

    it('should handle negative values', () => {
      expect(formatCurrency(-500)).toBe('-KES 500.00');
    });

    it('should handle large numbers', () => {
      expect(formatCurrency(1000000)).toBe('KES 1,000,000.00');
    });
  });

  describe('formatDate', () => {
    it('should format dates correctly', () => {
      const date = new Date('2024-01-15');
      const formatted = formatDate(date);
      expect(formatted).toMatch(/Jan 15, 2024/);
    });

    it('should handle string dates', () => {
      const formatted = formatDate('2024-01-15');
      expect(formatted).toBeTruthy();
    });
  });

  describe('formatDateTime', () => {
    it('should format datetime correctly', () => {
      const date = new Date('2024-01-15T14:30:00');
      const formatted = formatDateTime(date);
      expect(formatted).toMatch(/Jan 15, 2024/);
      expect(formatted).toMatch(/2:30/);
    });
  });

  describe('formatPercentage', () => {
    it('should format percentages correctly', () => {
      expect(formatPercentage(0.5)).toBe('50.00%');
      expect(formatPercentage(0.755)).toBe('75.50%');
      expect(formatPercentage(1)).toBe('100.00%');
    });

    it('should handle edge cases', () => {
      expect(formatPercentage(0)).toBe('0.00%');
      expect(formatPercentage(0.001)).toBe('0.10%');
    });
  });
});
