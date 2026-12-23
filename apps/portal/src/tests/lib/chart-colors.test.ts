import { describe, it, expect } from 'vitest';
import {
  CHART_COLORS,
  getChartColor,
  getChartPalette,
  getStatusColor,
} from '@/lib/chart-colors';
import type { ChartColorKey } from '@/lib/chart-colors';

describe('CHART_COLORS', () => {
  it('exports a non-empty object', () => {
    expect(Object.keys(CHART_COLORS).length).toBeGreaterThan(0);
  });

  it('contains all semantic status keys', () => {
    expect(CHART_COLORS).toHaveProperty('success');
    expect(CHART_COLORS).toHaveProperty('warning');
    expect(CHART_COLORS).toHaveProperty('error');
    expect(CHART_COLORS).toHaveProperty('info');
    expect(CHART_COLORS).toHaveProperty('neutral');
  });

  it('contains all Okabe-Ito palette keys', () => {
    const okabeKeys = ['black', 'orange', 'skyBlue', 'bluishGreen', 'yellow', 'blue', 'vermillion', 'reddishPurple'];
    for (const key of okabeKeys) {
      expect(CHART_COLORS).toHaveProperty(key);
    }
  });

  it('contains payment method color keys', () => {
    expect(CHART_COLORS).toHaveProperty('mpesa');
    expect(CHART_COLORS).toHaveProperty('bank_transfer');
    expect(CHART_COLORS).toHaveProperty('card');
    expect(CHART_COLORS).toHaveProperty('cash');
    expect(CHART_COLORS).toHaveProperty('unknown');
  });

  it('all color values are HSL strings', () => {
    expect(Object.entries(CHART_COLORS).length).toBeGreaterThan(0);
    for (const [, value] of Object.entries(CHART_COLORS)) {
      expect(value).toMatch(/^hsl\(/);
    }
  });

  it('does not use raw hex color values', () => {
    expect(Object.entries(CHART_COLORS).length).toBeGreaterThan(0);
    for (const [, value] of Object.entries(CHART_COLORS)) {
      expect(value).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    }
  });
});

describe('getChartColor', () => {
  it('returns the exact color string for a valid key', () => {
    expect(getChartColor('blue')).toBe(CHART_COLORS.blue);
  });

  it('returns the mpesa color', () => {
    expect(getChartColor('mpesa')).toBe(CHART_COLORS.mpesa);
  });

  it('returns the success status color', () => {
    expect(getChartColor('success')).toBe(CHART_COLORS.success);
  });

  it('returns an HSL string for every exported key', () => {
    const keys = Object.keys(CHART_COLORS) as ChartColorKey[];
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) {
      expect(getChartColor(key)).toMatch(/^hsl\(/);
    }
  });
});

describe('getChartPalette', () => {
  it('returns 8 colors by default', () => {
    const palette = getChartPalette();
    expect(palette).toHaveLength(8);
  });

  it('returns the requested count when less than 8', () => {
    expect(getChartPalette(3)).toHaveLength(3);
  });

  it('clamps to 8 even when a larger count is requested', () => {
    expect(getChartPalette(20)).toHaveLength(8);
  });

  it('returns 0 colors when count is 0', () => {
    expect(getChartPalette(0)).toHaveLength(0);
  });

  it('all returned values are HSL strings', () => {
    expect(getChartPalette(8).length).toBeGreaterThan(0);
    for (const color of getChartPalette(8)) {
      expect(color).toMatch(/^hsl\(/);
    }
  });

  it('first color is blue (Okabe-Ito preferred)', () => {
    const palette = getChartPalette(1);
    expect(palette[0]).toBe(CHART_COLORS.blue);
  });

  it('palette contains no duplicate colors', () => {
    const palette = getChartPalette(8);
    const unique = new Set(palette);
    expect(unique.size).toBe(8);
  });
});

describe('getStatusColor', () => {
  const statusKeys = ['success', 'warning', 'error', 'info', 'neutral'] as const;

  it.each(statusKeys)('returns correct HSL string for status "%s"', (status) => {
    const color = getStatusColor(status);
    expect(color).toBe(CHART_COLORS[status]);
    expect(color).toMatch(/^hsl\(/);
  });
});
