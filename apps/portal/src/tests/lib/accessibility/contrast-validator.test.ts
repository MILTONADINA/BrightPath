/**
 * Tests for lib/accessibility/contrast-validator.ts
 */

import { describe, it, expect } from 'vitest';
import {
  ContrastValidator,
  contrastValidator,
  validateContrast,
  validateHSLContrast,
} from '@/lib/accessibility/contrast-validator';

describe('accessibility/contrast-validator', () => {
  describe('ContrastValidator class', () => {
    const validator = new ContrastValidator();

    it('is instantiable', () => {
      expect(validator).toBeDefined();
    });

    describe('validateContrast', () => {
      it('passes for black on white (normal text)', () => {
        const result = validator.validateContrast('#000000', '#ffffff', 'normal');
        expect(result.passes).toBe(true);
        expect(result.ratio).toBeGreaterThan(4.5);
        expect(result.required).toBe(4.5);
        expect(result.isCritical).toBe(false);
      });

      it('fails for very similar colors', () => {
        const result = validator.validateContrast('#cccccc', '#ffffff', 'normal');
        expect(result.passes).toBe(false);
        expect(result.ratio).toBeLessThan(4.5);
        expect(result.isCritical).toBe(true);
        expect(result.suggestion).toBeDefined();
      });

      it('uses ratio 3.0 for large text context', () => {
        const result = validator.validateContrast('#767676', '#ffffff', 'large');
        expect(result.required).toBe(3.0);
      });

      it('uses ratio 3.0 for ui context', () => {
        const result = validator.validateContrast('#767676', '#ffffff', 'ui');
        expect(result.required).toBe(3.0);
      });

      it('returns error result for invalid color', () => {
        const result = validator.validateContrast('not-a-color!!invalid!!', '#ffffff');
        expect(result.passes).toBe(false);
        // ratio is 0 on hard parse failure, NaN on partial parse — either indicates error
        expect(result.message.toLowerCase()).toMatch(/error|unsupported|nan/i);
      });

      it('includes message in result', () => {
        const pass = validator.validateContrast('#000', '#fff');
        expect(pass.message).toContain('Contrast ratio');

        const fail = validator.validateContrast('#ccc', '#fff');
        expect(fail.message).toContain('Contrast ratio');
      });

      it('handles 3-character hex shorthand', () => {
        const result = validator.validateContrast('#000', '#fff');
        expect(result.passes).toBe(true);
      });

      it('handles hsl() format', () => {
        const result = validator.validateContrast('hsl(0, 0%, 0%)', 'hsl(0, 0%, 100%)');
        expect(result.passes).toBe(true);
      });

      it('handles rgb() format', () => {
        const result = validator.validateContrast('rgb(0, 0, 0)', 'rgb(255, 255, 255)');
        expect(result.passes).toBe(true);
      });
    });

    describe('validateHSLContrast', () => {
      it('validates HSL colors with percent signs', () => {
        const result = validator.validateHSLContrast('0 0% 0%', '0 0% 100%');
        expect(result.passes).toBe(true);
        expect(result.ratio).toBeGreaterThan(4.5);
      });

      it('validates HSL colors without percent signs', () => {
        const result = validator.validateHSLContrast('0 0 0', '0 0 100');
        expect(result).toBeDefined();
        expect(result.ratio).toBeGreaterThanOrEqual(0);
      });
    });

    describe('getAccessibilityLevel', () => {
      it('returns AAA for ratio >= 7.0 (normal)', () => {
        const result = validator.getAccessibilityLevel(7.5, 'normal');
        expect(result.level).toBe('AAA');
      });

      it('returns AA for ratio 4.5-7.0 (normal)', () => {
        const result = validator.getAccessibilityLevel(5.0, 'normal');
        expect(result.level).toBe('AA');
      });

      it('returns fail for ratio < 4.5 (normal)', () => {
        const result = validator.getAccessibilityLevel(3.0, 'normal');
        expect(result.level).toBe('fail');
      });

      it('returns AAA for ratio >= 4.5 (large)', () => {
        const result = validator.getAccessibilityLevel(5.0, 'large');
        expect(result.level).toBe('AAA');
      });

      it('returns AA for ratio 3.0-4.5 (large)', () => {
        const result = validator.getAccessibilityLevel(3.5, 'large');
        expect(result.level).toBe('AA');
      });

      it('returns fail for ratio < 3.0 (large)', () => {
        const result = validator.getAccessibilityLevel(2.0, 'large');
        expect(result.level).toBe('fail');
      });

      it('includes message in result', () => {
        const result = validator.getAccessibilityLevel(7.5, 'normal');
        expect(result.message).toBeDefined();
        expect(typeof result.message).toBe('string');
      });
    });
  });

  describe('contrastValidator singleton', () => {
    it('is exported and usable', () => {
      expect(contrastValidator).toBeInstanceOf(ContrastValidator);
    });
  });

  describe('validateContrast convenience function', () => {
    it('delegates to singleton instance', () => {
      const result = validateContrast('#000', '#fff');
      expect(result.passes).toBe(true);
    });

    it('passes context parameter', () => {
      const result = validateContrast('#767676', '#fff', 'large');
      expect(result.required).toBe(3.0);
    });
  });

  describe('validateHSLContrast convenience function', () => {
    it('delegates to singleton instance', () => {
      const result = validateHSLContrast('0 0% 0%', '0 0% 100%');
      expect(result.passes).toBe(true);
    });
  });
});
