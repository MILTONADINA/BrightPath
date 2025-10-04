/**
 * Chart color tokens - centralized color management for charts
 * Maps to theme semantic tokens for consistency
 */

export const CHART_COLORS = {
  // Status colors
  success: 'hsl(var(--success))',
  warning: 'hsl(var(--warning))',
  error: 'hsl(var(--destructive))',
  info: 'hsl(var(--primary))',
  neutral: 'hsl(var(--muted-foreground))',

  // Chart palette (derived from theme)
  primary: 'hsl(var(--chart-1))',
  secondary: 'hsl(var(--chart-2))',
  tertiary: 'hsl(var(--chart-3))',
  quaternary: 'hsl(var(--chart-4))',
  quinary: 'hsl(var(--chart-5))',

  // Payment methods
  mpesa: 'hsl(142 76% 36%)', // Green
  bank_transfer: 'hsl(217 91% 60%)', // Blue
  card: 'hsl(262 83% 58%)', // Purple
  cash: 'hsl(38 92% 50%)', // Orange
  unknown: 'hsl(215 16% 47%)', // Gray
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
 */
export function getChartPalette(count: number = 5): string[] {
  const palette = [
    CHART_COLORS.primary,
    CHART_COLORS.secondary,
    CHART_COLORS.tertiary,
    CHART_COLORS.quaternary,
    CHART_COLORS.quinary,
  ];
  return palette.slice(0, count);
}

/**
 * Get status color
 */
export function getStatusColor(status: 'success' | 'warning' | 'error' | 'info' | 'neutral'): string {
  return CHART_COLORS[status];
}
