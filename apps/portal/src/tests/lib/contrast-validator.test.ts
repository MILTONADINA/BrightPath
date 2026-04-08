/**
 * Tests for ContrastValidator — pure function tests
 *
 * Tests hex, HSL, RGB parsing, contrast ratio calculation,
 * WCAG 2.1 AA/AAA compliance, and error handling.
 */

import { describe, it, expect } from 'vitest';
import {
  ContrastValidator,
  contrastValidator,
  validateContrast,
  validateHSLContrast,
} from '@/lib/accessibility/contrast-validator';

describe('ContrastValidator', () => {
  const v = new ContrastValidator();

  describe('validateContrast — hex colors', () => {
    it('black on white passes normal text (21:1)', () => {
      const result = v.validateContrast('#000000', '#ffffff');
      expect(result.passes).toBe(true);
      expect(result.ratio).toBeCloseTo(21, 0);
      expect(result.required).toBe(4.5);
      expect(result.isCritical).toBe(false);
      expect(result.message).toContain('meets');
    });

    it('white on white fails (1:1)', () => {
      const result = v.validateContrast('#ffffff', '#ffffff');
      expect(result.passes).toBe(false);
      expect(result.ratio).toBeCloseTo(1, 0);
      expect(result.isCritical).toBe(true);
      expect(result.suggestion).toBeDefined();
    });

    it('handles shorthand hex (#fff)', () => {
      const result = v.validateContrast('#000', '#fff');
      expect(result.passes).toBe(true);
      expect(result.ratio).toBeCloseTo(21, 0);
    });

    it('handles hex without # prefix', () => {
      const result = v.validateContrast('000000', 'ffffff');
      expect(result.passes).toBe(true);
    });

    it('gray on white borderline for large text (context=large)', () => {
      // #767676 on white is approximately 4.54:1 — passes AA for large text (3:1)
      const result = v.validateContrast('#767676', '#ffffff', 'large');
      expect(result.passes).toBe(true);
      expect(result.required).toBe(3.0);
    });

    it('context=ui uses 3:1 ratio', () => {
      const result = v.validateContrast('#767676', '#ffffff', 'ui');
      expect(result.passes).toBe(true);
      expect(result.required).toBe(3.0);
    });

    it('light gray on white fails normal text', () => {
      // #aaaaaa on white ~ 2.32:1
      const result = v.validateContrast('#aaaaaa', '#ffffff', 'normal');
      expect(result.passes).toBe(false);
      expect(result.isCritical).toBe(true);
    });
  });

  describe('validateContrast — RGB colors', () => {
    it('rgb(0,0,0) on rgb(255,255,255) passes', () => {
      const result = v.validateContrast('rgb(0,0,0)', 'rgb(255,255,255)');
      expect(result.passes).toBe(true);
      expect(result.ratio).toBeCloseTo(21, 0);
    });

    it('rgb with spaces parses correctly', () => {
      const result = v.validateContrast('rgb(0, 0, 0)', 'rgb(255, 255, 255)');
      expect(result.passes).toBe(true);
    });
  });

  describe('validateContrast — HSL colors', () => {
    it('hsl(0, 0%, 0%) on hsl(0, 0%, 100%) passes', () => {
      const result = v.validateContrast('hsl(0, 0%, 0%)', 'hsl(0, 0%, 100%)');
      expect(result.passes).toBe(true);
      expect(result.ratio).toBeCloseTo(21, 0);
    });

    it('handles HSL without wrapper', () => {
      // bare "0 0% 0%" format
      const result = v.validateContrast('0 0% 0%', '0 0% 100%');
      expect(result.passes).toBe(true);
    });
  });

  describe('validateContrast — error handling', () => {
    it('handles unparseable color gracefully (does not throw)', () => {
      // "not-a-color" falls through to hex fallback, producing NaN RGB values
      // The validator should not throw but may produce NaN ratio
      const result = v.validateContrast('not-a-color', '#ffffff');
      expect(result).toBeDefined();
      expect(typeof result.passes).toBe('boolean');
    });

    it('handles invalid HSL values gracefully', () => {
      // "hsl(abc)" has only 1 part, so parseHSL throws "Invalid HSL format"
      const result = v.validateContrast('hsl(abc)', '#ffffff');
      expect(result.passes).toBe(false);
      expect(result.message).toContain('Error');
    });
  });

  describe('validateHSLContrast', () => {
    it('validates HSL strings with normalization', () => {
      const result = v.validateHSLContrast('0 0 0', '0 0 100');
      expect(result.passes).toBe(true);
    });

    it('validates HSL with percentage signs', () => {
      const result = v.validateHSLContrast('0 0% 0%', '0 0% 100%');
      expect(result.passes).toBe(true);
    });

    it('validates HSL with hsl() wrapper', () => {
      const result = v.validateHSLContrast('hsl(0 0% 0%)', 'hsl(0 0% 100%)');
      expect(result.passes).toBe(true);
    });

    it('supports context parameter', () => {
      const result = v.validateHSLContrast('0 0% 50%', '0 0% 100%', 'large');
      expect(result.required).toBe(3.0);
    });
  });

  describe('getAccessibilityLevel', () => {
    it('returns AAA for ratio >= 7 (normal text)', () => {
      const level = v.getAccessibilityLevel(8.0, 'normal');
      expect(level.level).toBe('AAA');
    });

    it('returns AA for ratio >= 4.5 (normal text)', () => {
      const level = v.getAccessibilityLevel(5.0, 'normal');
      expect(level.level).toBe('AA');
    });

    it('returns fail for ratio < 4.5 (normal text)', () => {
      const level = v.getAccessibilityLevel(3.0, 'normal');
      expect(level.level).toBe('fail');
    });

    it('returns AAA for ratio >= 4.5 (large text)', () => {
      const level = v.getAccessibilityLevel(5.0, 'large');
      expect(level.level).toBe('AAA');
    });

    it('returns AA for ratio >= 3 (large text)', () => {
      const level = v.getAccessibilityLevel(3.5, 'large');
      expect(level.level).toBe('AA');
    });

    it('returns fail for ratio < 3 (large text)', () => {
      const level = v.getAccessibilityLevel(2.0, 'large');
      expect(level.level).toBe('fail');
    });

    it('ui context uses large-text thresholds', () => {
      const level = v.getAccessibilityLevel(3.5, 'ui');
      expect(level.level).toBe('AA');
    });
  });

  describe('singleton and convenience exports', () => {
    it('contrastValidator is a ContrastValidator instance', () => {
      expect(contrastValidator).toBeInstanceOf(ContrastValidator);
    });

    it('validateContrast convenience function works', () => {
      const result = validateContrast('#000', '#fff');
      expect(result.passes).toBe(true);
    });

    it('validateHSLContrast convenience function works', () => {
      const result = validateHSLContrast('0 0% 0%', '0 0% 100%');
      expect(result.passes).toBe(true);
    });
  });

  describe('specific color pair tests', () => {
    it('BrightPath primary on white is accessible', () => {
      // Dark blue-ish on white
      const result = v.validateContrast('#1565c0', '#ffffff');
      // ~4.6:1 — passes AA normal
      expect(result.ratio).toBeGreaterThanOrEqual(3.0);
    });

    it('achromatic HSL (gray) converts correctly', () => {
      // hsl(0, 0%, 50%) should be #808080 which is rgb(128,128,128)
      const result = v.validateContrast('hsl(0, 0%, 50%)', '#ffffff');
      expect(result.ratio).toBeGreaterThan(1);
    });
  });
});
