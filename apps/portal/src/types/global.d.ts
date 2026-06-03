/**
 * Global type declarations and overrides for legacy code compatibility
 */

declare module '*.tsx' {
  const content: unknown;
  export default content;
}

// Allow implicit any for chart/analytics data
declare global {
  interface Window {
    // Global window extensions
    __REACT_LOADED__?: boolean;
    React?: typeof import('react');
    ReactDOM?: { createRoot: typeof import('react-dom/client').createRoot };
  }

  // Allow unknown for record types in legacy analytics/reports
   
  type LegacyChartData = Record<string, unknown>;
   
  type LegacyAnalyticsData = Record<string, unknown>;
}

export {};
