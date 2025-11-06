/**
 * Global type declarations and overrides for legacy code compatibility
 */

declare module '*.tsx' {
  const content: any;
  export default content;
}

// Allow implicit any for chart/analytics data
declare global {
  interface Window {
    // Add any window extensions here
  }
  
  // Allow any for unknown record types in legacy analytics/reports
  type LegacyChartData = any;
  type LegacyAnalyticsData = any;
}

export {};
