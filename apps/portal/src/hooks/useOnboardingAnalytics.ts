import { useQuery } from '@tanstack/react-query';
import * as analyticsApi from '@/lib/api/analytics';
import { useAuth } from '@/contexts/AuthContext';

// Re-export types from API
export type { OnboardingFunnelData, StepMetrics, EngagementSummary } from '@/lib/api/analytics';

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
    queryKey: ['engagement-metrics'],
    queryFn: async () => {
      return analyticsApi.fetchEngagementMetrics(days);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}
