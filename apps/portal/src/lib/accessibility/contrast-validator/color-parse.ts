import type { ParsedColor } from "./types";

/**
 * Parse hex color to RGB
 */
export function parseHex(hex: string): ParsedColor {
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
export function parseHSL(hsl: string): ParsedColor {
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
export function parseRGB(rgb: string): ParsedColor {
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
export function parseColor(color: string): ParsedColor {
  color = color.trim().toLowerCase();

  if (color.startsWith('#')) {
    return parseHex(color);
  } else if (color.startsWith('hsl')) {
    return parseHSL(color);
  } else if (color.startsWith('rgb')) {
    return parseRGB(color);
  } else if (/^\d+\s+\d+%\s+\d+%/.test(color) || /^\d+\s+\d+\s+\d+/.test(color)) {
    // HSL format without "hsl()" wrapper
    return parseHSL(color);
  } else {
    // Try hex without #
    try {
      return parseHex('#' + color);
    } catch {
      throw new Error(`Unsupported color format: ${color}`);
    }
  }
}

/**
 * Calculate relative luminance of a color
 * Based on WCAG 2.1 specification
 */
export function getLuminance(color: ParsedColor): number {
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
export function getContrastRatio(color1: ParsedColor, color2: ParsedColor): number {
  const lum1 = getLuminance(color1);
  const lum2 = getLuminance(color2);

  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);

  return (lighter + 0.05) / (darker + 0.05);
}
