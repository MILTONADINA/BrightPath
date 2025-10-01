import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Analytics } from "@/lib/analytics";

export function useAnalyticsTracking() {
  const location = useLocation();

  // Track page views
  useEffect(() => {
    Analytics.trackPageView(location.pathname);
  }, [location]);

  return {
    trackAction: Analytics.trackAction,
    trackError: Analytics.trackError,
    trackPerformance: Analytics.trackPerformance,
  };
}