import { describe, it, expect } from 'vitest';
import { formatCurrency, formatDate, formatDateTime, formatPercentage } from '@/lib/formatters';

describe('Formatters', () => {
  describe('formatCurrency', () => {
    it('should format currency correctly', () => {
      const result = formatCurrency(1000);
      expect(result).toContain('KES');
      expect(result).toContain('1,000');

      const result2 = formatCurrency(1234.56);
      expect(result2).toContain('KES');
      expect(result2).toContain('1,234');

      const zero = formatCurrency(0);
      expect(zero).toContain('KES');
      expect(zero).toContain('0');
    });

    it('should handle negative values', () => {
      const result = formatCurrency(-500);
      expect(result).toContain('KES');
      expect(result).toContain('500');
    });

    it('should handle large numbers', () => {
      const result = formatCurrency(1000000);
      expect(result).toContain('KES');
      expect(result).toContain('1,000,000');
    });
  });

  describe('formatDate', () => {
    it('should format dates correctly', () => {
      const date = new Date('2024-01-15T12:00:00Z');
      const formatted = formatDate(date);
      expect(formatted).toMatch(/Jan \d{1,2}, 2024/);
    });

    it('should handle string dates', () => {
      const formatted = formatDate('2024-01-15T12:00:00Z');
      expect(formatted).toBeTruthy();
      expect(formatted).toContain('2024');
    });
  });

  describe('formatDateTime', () => {
    it('should format datetime correctly', () => {
      const date = new Date('2024-01-15T14:30:00');
      const formatted = formatDateTime(date);
      expect(formatted).toMatch(/Jan \d{1,2}, 2024/);
      expect(formatted).toMatch(/\d{1,2}:30/);
    });
  });

  describe('formatPercentage', () => {
    it('should format percentages correctly', () => {
      const p50 = formatPercentage(0.5);
      expect(p50).toContain('50');
      expect(p50).toContain('%');

      const p100 = formatPercentage(1);
      expect(p100).toContain('100');
      expect(p100).toContain('%');
    });

    it('should handle edge cases', () => {
      const zero = formatPercentage(0);
      expect(zero).toContain('0');
      expect(zero).toContain('%');
    });
  });
});
