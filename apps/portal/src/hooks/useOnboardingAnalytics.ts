import { useQuery } from '@tanstack/react-query';
import * as analyticsApi from '@/lib/api/analytics';
import { useAuth } from '@/contexts/AuthContext';

// Re-export types from API
export type { OnboardingFunnelData, StepMetrics, EngagementMetrics } from '@/lib/api/analytics';

/**
 * Hook to fetch onboarding funnel analytics data
 */
export function useOnboardingFunnelData(
  startDate?: Date,
  endDate?: Date
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['onboarding-funnel', profile?.tenant_id, startDate?.toISOString(), endDate?.toISOString()],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return analyticsApi.getOnboardingFunnelData(profile.tenant_id, startDate, endDate);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Hook to track onboarding events
 */
export function useTrackOnboardingEvent() {
  return async (
    eventType: 'step_started' | 'step_completed' | 'step_abandoned' | 'onboarding_completed',
    stepName?: string,
    startedAt?: Date,
    completedAt?: Date,
    metadata?: Record<string, unknown>
  ) => {
    return analyticsApi.trackOnboardingEvent(eventType, stepName, startedAt, completedAt, metadata);
  };
}

/**
 * Hook to fetch user engagement metrics
 */
export function useEngagementMetrics(days: number = 30) {
  return useQuery({
    queryKey: ['engagement-metrics', days],
    queryFn: async () => {
      return analyticsApi.fetchEngagementMetrics(days);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Calculate DAU, WAU, MAU from engagement data
 */
export function useActiveUserMetrics() {
  const { data: engagementData } = useEngagementMetrics(30);

  if (!Array.isArray(engagementData) || engagementData.length === 0) {
    return { dau: 0, wau: 0, mau: 0 };
  }

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const monthAgo = new Date(today);
  monthAgo.setDate(monthAgo.getDate() - 30);

  const dau = engagementData
    .filter(d => new Date(d.date) >= yesterday)
    .reduce((sum, d) => sum + d.active_users, 0);

  const wau = engagementData
    .filter(d => new Date(d.date) >= weekAgo)
    .reduce((sum, d) => sum + d.active_users, 0);

  const mau = engagementData
    .filter(d => new Date(d.date) >= monthAgo)
    .reduce((sum, d) => sum + d.active_users, 0);

  return { dau, wau, mau };
}
