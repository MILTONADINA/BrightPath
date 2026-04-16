/**
 * Color Contrast Validator
 *
 * Validates color contrast ratios for WCAG 2.1 AA compliance.
 * Provides warnings and suggestions when contrast is insufficient.
 *
 * WCAG 2.1 AA Requirements:
 * - Normal text (16px or smaller): 4.5:1
 * - Large text (18pt+ or 14pt+ bold): 3:1
 * - UI components (non-text): 3:1
 */

import type { ContrastContext, ContrastResult, ParsedColor } from "./types";
import {
  getContrastRatio,
  getLuminance,
  parseColor,
} from "./color-parse";

export class ContrastValidator {
  /**
   * Adjust color lightness to meet contrast requirement
   */
  private adjustForContrast(
    foreground: ParsedColor,
    background: ParsedColor,
    requiredRatio: number
  ): string {
    // Convert to HSL for easier adjustment
    const fgLum = getLuminance(foreground);
    const bgLum = getLuminance(background);

    // Determine which color needs adjustment
    const isFgDarker = fgLum < bgLum;
    const _targetColor = isFgDarker ? foreground : background;

    // Simple adjustment: make darker color darker or lighter color lighter
    // This is a simplified approach - in production, you might want more sophisticated adjustment
    const _adjustment = requiredRatio > 4.5 ? 0.3 : 0.2;

    // For now, return a suggestion to manually adjust
    // In a full implementation, you'd calculate the exact HSL values needed
    return isFgDarker
      ? 'Try a darker shade for better contrast'
      : 'Try a lighter shade for better contrast';
  }

  /**
   * Validate contrast between two colors
   *
   * @param foreground - Foreground color (text or UI element)
   * @param background - Background color
   * @param context - Context for the color pair (normal text, large text, or UI)
   * @returns Contrast validation result
   */
  validateContrast(
    foreground: string,
    background: string,
    context: ContrastContext = 'normal'
  ): ContrastResult {
    try {
      const fg = parseColor(foreground);
      const bg = parseColor(background);

      const ratio = getContrastRatio(fg, bg);

      // Determine required ratio based on context
      const required =
        context === 'normal' ? 4.5 :
        context === 'large' ? 3.0 :
        3.0; // UI components

      const passes = ratio >= required;
      const isCritical = context === 'normal' && ratio < 4.5;

      let message: string;
      if (passes) {
        message = `Great! Contrast ratio ${ratio.toFixed(2)}:1 meets accessibility standards (${required}:1 needed)`;
      } else {
        message = `Contrast ratio ${ratio.toFixed(2)}:1 could be improved for better accessibility (${required}:1 recommended)`;
      }

      const suggestion = passes
        ? undefined
        : this.adjustForContrast(fg, bg, required);

      return {
        passes,
        ratio,
        required,
        message,
        suggestion,
        isCritical,
      };
    } catch (error) {
      return {
        passes: false,
        ratio: 0,
        required: context === 'normal' ? 4.5 : 3.0,
        message: `Error parsing colors: ${error instanceof Error ? error.message : 'Unknown error'}`,
        isCritical: true,
      };
    }
  }

  /**
   * Validate HSL color format used in CSS variables
   * Format: "h s% l%" or "h s l" (without %)
   */
  validateHSLContrast(
    foregroundHSL: string,
    backgroundHSL: string,
    context: ContrastContext = 'normal'
  ): ContrastResult {
    // Normalize HSL format
    const normalizeHSL = (hsl: string) => {
      // Remove "hsl(" and ")" if present
      hsl = hsl.replace(/^hsl\(/, '').replace(/\)$/, '').trim();
      const parts = hsl.split(/[\s,]+/).filter(p => p.trim());

      // Ensure percentages are present
      if (parts.length >= 3) {
        const h = parts[0];
        const s = parts[1].includes('%') ? parts[1] : `${parts[1]}%`;
        const l = parts[2].includes('%') ? parts[2] : `${parts[2]}%`;
        return `hsl(${h} ${s} ${l})`;
      }
      return `hsl(${hsl})`;
    };

    return this.validateContrast(
      normalizeHSL(foregroundHSL),
      normalizeHSL(backgroundHSL),
      context
    );
  }

  /**
   * Get accessibility level (AA, AAA, or fail)
   */
  getAccessibilityLevel(ratio: number, context: ContrastContext = 'normal'): {
    level: 'AAA' | 'AA' | 'fail';
    message: string;
  } {
    const normalAA = 4.5;
    const normalAAA = 7.0;
    const largeAA = 3.0;
    const largeAAA = 4.5;

    if (context === 'normal') {
      if (ratio >= normalAAA) {
        return { level: 'AAA', message: 'Meets WCAG 2.1 AAA standards' };
      } else if (ratio >= normalAA) {
        return { level: 'AA', message: 'Meets WCAG 2.1 AA standards' };
      } else {
        return { level: 'fail', message: 'Does not meet WCAG 2.1 AA standards' };
      }
    } else {
      if (ratio >= largeAAA) {
        return { level: 'AAA', message: 'Meets WCAG 2.1 AAA standards' };
      } else if (ratio >= largeAA) {
        return { level: 'AA', message: 'Meets WCAG 2.1 AA standards' };
      } else {
        return { level: 'fail', message: 'Does not meet WCAG 2.1 AA standards' };
      }
    }
  }
}

// Export singleton instance
export const contrastValidator = new ContrastValidator();

// Export convenience functions
export function validateContrast(
  foreground: string,
  background: string,
  context: ContrastContext = 'normal'
): ContrastResult {
  return contrastValidator.validateContrast(foreground, background, context);
}

export function validateHSLContrast(
  foregroundHSL: string,
  backgroundHSL: string,
  context: ContrastContext = 'normal'
): ContrastResult {
  return contrastValidator.validateHSLContrast(foregroundHSL, backgroundHSL, context);
}
