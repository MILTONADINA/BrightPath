import { describe, it, expect } from 'vitest';
import { formatCurrency } from '@/lib/utils';

describe('Utils', () => {
  describe('formatCurrency', () => {
    it('should format KES currency correctly', () => {
      const result = formatCurrency(1000, 'KES');
      expect(result).toContain('KSh');
      expect(result).toContain('1,000');
    });

    it('should format USD currency correctly', () => {
      const result = formatCurrency(1500.5, 'USD');
      expect(result).toContain('$');
      expect(result).toContain('1,500.5');
    });

    it('should default to KES when no currency specified', () => {
      const result = formatCurrency(500);
      expect(result).toContain('KSh');
    });

    it('should handle zero amount', () => {
      const result = formatCurrency(0, 'KES');
      expect(result).toContain('0');
    });

    it('should handle decimal amounts', () => {
      const result = formatCurrency(99.99, 'NGN');
      expect(result).toContain('₦');
      expect(result).toContain('99.99');
    });

    it('should handle unknown currencies gracefully', () => {
      const result = formatCurrency(1000, 'XYZ');
      // Should not throw, should contain the currency code
      expect(result).toBeDefined();
      expect(typeof result).toBe('string');
    });

    it('should format African currencies correctly', () => {
      expect(formatCurrency(2000, 'UGX')).toContain('USh');
      expect(formatCurrency(3000, 'TZS')).toContain('TSh');
      expect(formatCurrency(4000, 'GHS')).toContain('GH₵');
      expect(formatCurrency(5000, 'ZAR')).toContain('R');
    });
  });
});
