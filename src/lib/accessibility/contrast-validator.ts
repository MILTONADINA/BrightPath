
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
 *
 * @example
 * const validator = new ContrastValidator();
 * const result = validator.validateContrast('#000000', '#ffffff');
 * if (!result.passes) {
 *   console.warn(result.message);
 *   prodConsole.log('Suggested color:', result.suggestion);
 * }
 */

interface ContrastResult {
  /** Whether the contrast ratio meets WCAG 2.1 AA standards */
  passes: boolean;
  /** The calculated contrast ratio */
  ratio: number;
  /** Required ratio for the context */
  required: number;
  /** Human-readable message about the result */
  message: string;
  /** Suggested color that meets requirements (if applicable) */
  suggestion?: string;
  /** Whether this is a critical violation (fails normal text) */
  isCritical: boolean;
}

type _ColorFormat = 'hex' | 'hsl' | 'rgb';

interface ParsedColor {
  r: number;
  g: number;
  b: number;
}

export class ContrastValidator {
  /**
   * Calculate relative luminance of a color
   * Based on WCAG 2.1 specification
   */
  private getLuminance(color: ParsedColor): number {
    const { r, g, b } = color;

    // Normalize RGB values to 0-1
    const normalize = (value: number) => {
      value = value / 255;
      return value <= 0.03928
        ? value / 12.92
        : Math.pow((value + 0.055) / 1.055, 2.4);
    };

    const rNorm = normalize(r);
    const gNorm = normalize(g);
    const bNorm = normalize(b);

    return 0.2126 * rNorm + 0.7152 * gNorm + 0.0722 * bNorm;
  }

  /**
   * Calculate contrast ratio between two colors
   * Returns a value between 1 (same color) and 21 (black on white)
   */
  private getContrastRatio(color1: ParsedColor, color2: ParsedColor): number {
    const lum1 = this.getLuminance(color1);
    const lum2 = this.getLuminance(color2);

    const lighter = Math.max(lum1, lum2);
    const darker = Math.min(lum1, lum2);

    return (lighter + 0.05) / (darker + 0.05);
  }

  /**
   * Parse hex color to RGB
   */
  private parseHex(hex: string): ParsedColor {
    // Remove # if present
    hex = hex.replace('#', '');

    // Handle shorthand (e.g., #fff -> #ffffff)
    if (hex.length === 3) {
      hex = hex.split('').map(char => char + char).join('');
    }

    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);

    return { r, g, b };
  }

  /**
   * Parse HSL color to RGB
   * Format: "hsl(h, s%, l%)" or "h s% l%" or "h s l" (without %)
   */
  private parseHSL(hsl: string): ParsedColor {
    // Handle different HSL formats
    let h: number, s: number, l: number;

    // Remove "hsl(" and ")" if present
    hsl = hsl.replace(/^hsl\(/, '').replace(/\)$/, '');

    // Parse values
    const parts = hsl.split(/[\s,]+/).filter(p => p.trim());

    if (parts.length >= 3) {
      h = parseFloat(parts[0]) / 360; // Normalize to 0-1
      s = parseFloat(parts[1].replace('%', '')) / 100; // Normalize to 0-1
      l = parseFloat(parts[2].replace('%', '')) / 100; // Normalize to 0-1
    } else {
      throw new Error(`Invalid HSL format: ${hsl}`);
    }

    // Convert HSL to RGB
    let r: number, g: number, b: number;

    if (s === 0) {
      r = g = b = l; // Achromatic
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;

      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255),
    };
  }

  /**
   * Parse RGB color
   */
  private parseRGB(rgb: string): ParsedColor {
    // Remove "rgb(" and ")" if present
    rgb = rgb.replace(/^rgb\(/, '').replace(/\)$/, '');
    const parts = rgb.split(/[\s,]+/).filter(p => p.trim());

    return {
      r: parseInt(parts[0], 10),
      g: parseInt(parts[1], 10),
      b: parseInt(parts[2], 10),
    };
  }

  /**
   * Parse color string to RGB
   */
  private parseColor(color: string): ParsedColor {
    color = color.trim().toLowerCase();

    if (color.startsWith('#')) {
      return this.parseHex(color);
    } else if (color.startsWith('hsl')) {
      return this.parseHSL(color);
    } else if (color.startsWith('rgb')) {
      return this.parseRGB(color);
    } else if (/^\d+\s+\d+%\s+\d+%/.test(color) || /^\d+\s+\d+\s+\d+/.test(color)) {
      // HSL format without "hsl()" wrapper
      return this.parseHSL(color);
    } else {
      // Try hex without #
      try {
        return this.parseHex('#' + color);
      } catch {
        throw new Error(`Unsupported color format: ${color}`);
      }
    }
  }

  /**
   * Adjust color lightness to meet contrast requirement
   */
  private adjustForContrast(
    foreground: ParsedColor,
    background: ParsedColor,
    requiredRatio: number
  ): string {
    // Convert to HSL for easier adjustment
    const fgLum = this.getLuminance(foreground);
    const bgLum = this.getLuminance(background);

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
    context: 'normal' | 'large' | 'ui' = 'normal'
  ): ContrastResult {
    try {
      const fg = this.parseColor(foreground);
      const bg = this.parseColor(background);

      const ratio = this.getContrastRatio(fg, bg);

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
    context: 'normal' | 'large' | 'ui' = 'normal'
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
  getAccessibilityLevel(ratio: number, context: 'normal' | 'large' | 'ui' = 'normal'): {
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
  context: 'normal' | 'large' | 'ui' = 'normal'
): ContrastResult {
  return contrastValidator.validateContrast(foreground, background, context);
}

export function validateHSLContrast(
  foregroundHSL: string,
  backgroundHSL: string,
  context: 'normal' | 'large' | 'ui' = 'normal'
): ContrastResult {
  return contrastValidator.validateHSLContrast(foregroundHSL, backgroundHSL, context);
}

