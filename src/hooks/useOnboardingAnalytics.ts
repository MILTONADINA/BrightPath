import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface OnboardingFunnelData {
  total_started: number;
  step_completion: StepMetrics[];
  overall_completion_rate: number;
  avg_completion_time: number;
}

export interface StepMetrics {
  step_name: string;
  step_order: number;
  completed: number;
  abandoned: number;
  avg_time_spent: number;
  conversion_rate: number;
}

export interface EngagementMetrics {
  date: string;
  active_users: number;
  engaged_users: number;
  total_events: number;
  avg_session_duration: number;
}

/**
 * Hook to fetch onboarding funnel analytics data
 */
export function useOnboardingFunnelData(
  startDate?: Date,
  endDate?: Date
) {
  return useQuery({
    queryKey: ['onboarding-funnel', startDate?.toISOString(), endDate?.toISOString()],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_onboarding_funnel_data', {
        p_tenant_id: (await supabase.auth.getUser()).data.user?.user_metadata?.tenant_id,
        p_start_date: startDate?.toISOString(),
        p_end_date: endDate?.toISOString(),
      });

      if (error) throw error;
      return data as OnboardingFunnelData;
    },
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
    metadata?: Record<string, any>
  ) => {
    const { data, error } = await supabase.rpc('track_onboarding_event', {
      p_event_type: eventType,
      p_step_name: stepName,
      p_started_at: startedAt?.toISOString(),
      p_completed_at: completedAt?.toISOString(),
      p_metadata: metadata,
    });

    if (error) {
      console.error('Failed to track onboarding event:', error);
      return null;
    }

    return data;
  };
}

/**
 * Hook to fetch user engagement metrics
 */
export function useEngagementMetrics(days: number = 30) {
  return useQuery({
    queryKey: ['engagement-metrics', days],
    queryFn: async () => {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const { data, error } = await supabase
        .from('user_engagement_metrics')
        .select('*')
        .gte('date', startDate.toISOString())
        .order('date', { ascending: true });

      if (error) throw error;
      return data as EngagementMetrics[];
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Calculate DAU, WAU, MAU from engagement data
 */
export function useActiveUserMetrics() {
  const { data: engagementData } = useEngagementMetrics(30);

  if (!engagementData) {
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
