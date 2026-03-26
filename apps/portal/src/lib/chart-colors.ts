/**
 * Chart color tokens - Okabe-Ito color-blind safe palette
 * Professional, accessible colors for data visualization
 */

export const CHART_COLORS = {
  // Status colors (semantic)
  success: 'hsl(var(--success))',
  warning: 'hsl(var(--warning))',
  error: 'hsl(var(--destructive))',
  info: 'hsl(var(--primary))',
  neutral: 'hsl(var(--muted-foreground))',

  // Okabe-Ito palette (color-blind safe, professional)
  // Note: These are HSL approximations of the Okabe-Ito palette
  black: 'hsl(0 0% 0%)',          // #000000
  orange: 'hsl(28 100% 45%)',     // #E69F00
  skyBlue: 'hsl(202 100% 65%)',   // #56B4E9
  bluishGreen: 'hsl(164 100% 31%)', // #009E73
  yellow: 'hsl(56 100% 60%)',     // #F0E442
  blue: 'hsl(202 100% 35%)',      // #0072B2
  vermillion: 'hsl(14 100% 42%)', // #D55E00
  reddishPurple: 'hsl(326 39% 64%)', // #CC79A7

  // Payment methods (using Okabe-Ito palette)
  mpesa: 'hsl(164 100% 31%)',     // Bluish green
  bank_transfer: 'hsl(202 100% 35%)', // Blue
  card: 'hsl(326 39% 64%)',       // Reddish purple
  cash: 'hsl(28 100% 45%)',       // Orange
  unknown: 'hsl(215 16% 47%)',    // Gray
} as const;

export type ChartColorKey = keyof typeof CHART_COLORS;

/**
 * Get chart color by key
 */
export function getChartColor(key: ChartColorKey): string {
  return CHART_COLORS[key];
}

/**
 * Get color palette for multi-series charts
 * Uses Okabe-Ito color-blind safe palette
 */
export function getChartPalette(count: number = 8): string[] {
  const palette = [
    CHART_COLORS.blue,
    CHART_COLORS.orange,
    CHART_COLORS.bluishGreen,
    CHART_COLORS.yellow,
    CHART_COLORS.skyBlue,
    CHART_COLORS.vermillion,
    CHART_COLORS.reddishPurple,
    CHART_COLORS.black,
  ];
  return palette.slice(0, Math.min(count, 8));
}

/**
 * Get status color
 */
export function getStatusColor(status: 'success' | 'warning' | 'error' | 'info' | 'neutral'): string {
  return CHART_COLORS[status];
}
