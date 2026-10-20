import { Analytics } from "./AnalyticsService";

// Register Analytics as the global error tracker for production logger
// This avoids circular dependency: analytics -> client -> production-logger -> analytics
import { registerErrorTracker } from "../production-logger";
registerErrorTracker({
  trackError: (error, context, severity) => {
    void Analytics.trackError(error, context, severity); // void: trackEvent swallows its own errors
  }
});

export type { AnalyticsEventProperties, TrackEventOptions } from "./types";
export { AnalyticsService, Analytics } from "./AnalyticsService";
export { PerformanceMonitor } from "./PerformanceMonitor";
