import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Analytics } from "@/lib/analytics";
import { AnalyticsEventProperties } from "@/types/database";

export function useAnalyticsTracking() {
  const location = useLocation();

  // Track page views
  useEffect(() => {
    void Analytics.trackEvent("page.viewed", { pathname: location.pathname }); // trackEvent catches its own errors
  }, [location]);

  return {
    trackAction: (action: string, properties?: AnalyticsEventProperties) =>
      Analytics.trackEvent(`action.${action}`, properties),
    trackError: (error: string, properties?: AnalyticsEventProperties) =>
      Analytics.trackEvent("error.occurred", { error, ...properties }),
    trackPerformance: (metric: string, value: number) =>
      Analytics.trackEvent("performance.metric", { metric, value }),
  };
}