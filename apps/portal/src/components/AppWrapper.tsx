/**
 * App Wrapper Component
 * Applies accessibility, RTL settings, real-time notifications, and analytics to the app
 */

import { useRTL } from "@/hooks/useRTL";
import { useAccessibility } from "@/hooks/useAccessibility";
import { useRealtimeNotifications } from "@/hooks/useRealtimeNotifications";
import { useAnalyticsTracking } from "@/hooks/useAnalyticsTracking";
import { usePostHogAnalytics } from "@/hooks/usePostHogAnalytics";
import { useAuth } from "@/contexts/AuthContext";
import { ReactNode } from "react";

interface AppWrapperProps {
  children: ReactNode;
}

export function AppWrapper({ children }: AppWrapperProps) {
  const { user } = useAuth();

  // Initialize RTL support
  useRTL();

  // Initialize accessibility preferences
  useAccessibility();

  // Initialize real-time notifications for logged-in users
  useRealtimeNotifications(user?.id);

  // Initialize analytics tracking for page views
  useAnalyticsTracking();

  // Initialize PostHog analytics (page views, user identification)
  usePostHogAnalytics();

  return <>{children}</>;
}
