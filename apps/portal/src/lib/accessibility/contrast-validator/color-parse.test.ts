import { describe, expect, it } from 'vitest';
import { getContrastRatio, getLuminance, parseColor, parseHSL, parseHex, parseRGB } from './color-parse';

describe('colour string parsing', () => {
  it('expands 3-digit hex shorthand and reads 6-digit hex', () => {
    expect(parseHex('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHex('#0a0b0c')).toEqual({ r: 10, g: 11, b: 12 });
  });

  it('parses rgb() and hsl() notation, including the bare space-separated HSL form', () => {
    expect(parseRGB('rgb(1, 2, 3)')).toEqual({ r: 1, g: 2, b: 3 });
    expect(parseHSL('hsl(0, 100%, 50%)')).toEqual({ r: 255, g: 0, b: 0 });
    expect(parseColor('0 0% 100%')).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('dispatches parseColor by notation, ignoring case and surrounding whitespace', () => {
    expect(parseColor('  #000000 ')).toEqual({ r: 0, g: 0, b: 0 });
    expect(parseColor('RGB(16, 32, 48)')).toEqual({ r: 16, g: 32, b: 48 });
  });

  it('rejects an hsl() string with too few components rather than guessing', () => {
    expect(() => parseHSL('hsl(120)')).toThrow('Invalid HSL format');
  });
});

describe('WCAG luminance and contrast', () => {
  it('gives white on black the maximum 21:1 ratio and identical colours 1:1', () => {
    const black = { r: 0, g: 0, b: 0 };
    const white = { r: 255, g: 255, b: 255 };
    expect(getLuminance(white)).toBeCloseTo(1, 5);
    expect(getLuminance(black)).toBe(0);
    expect(getContrastRatio(white, black)).toBeCloseTo(21, 5);
    expect(getContrastRatio(black, white)).toBeCloseTo(21, 5);
    expect(getContrastRatio(white, white)).toBeCloseTo(1, 5);
  });
});
