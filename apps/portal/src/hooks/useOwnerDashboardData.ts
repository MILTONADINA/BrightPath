/**
 * Hook for Owner Dashboard data queries
 * Extracted from OwnerDashboard page
 *
 * INV-TRUTH-001: a failed read is never substituted with a plausible value.
 * The stats/schools queries used to swallow failures and hand the dashboard
 * `{ totalSchools: 0, totalStudents: 0, totalStaff: 0 }` and `[]`, which the
 * page painted as a genuine measurement of an empty network. They now rethrow
 * so the page can render a distinct failure state (the same treatment the
 * subscription query already gets).
 */

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
  fetchOwnerContext,
  fetchNetworkStats,
  fetchNetworkSubscription,
  fetchDashboardSchools,
  fetchDashboardMetrics,
} from '@/lib/api/owner';
import { prodConsole } from '@/lib/production-logger';

export const SUBSCRIPTION_UNAVAILABLE_LABEL = 'Subscription unavailable';

export function useOwnerDashboardData(searchQuery: string) {
  const { user } = useAuth();

  const {
    data: ownerContext,
    error: contextError,
    refetch: retryContext,
  } = useQuery({
    queryKey: ['owner-organization', user?.id],
    queryFn: async () => {
      try {
        return await fetchOwnerContext();
      } catch (error) {
        toast.error('Failed to load organization context');
        throw error;
      }
    },
    enabled: !!user?.id,
  });

  const {
    data: networkStats,
    isLoading: statsLoading,
    error: statsQueryError,
    refetch: retryStatsQuery,
  } = useQuery({
    queryKey: ['network-stats', ownerContext?.organization_id],
    queryFn: async () => {
      try {
        return await fetchNetworkStats();
      } catch (error) {
        toast.error('Failed to load network stats');
        throw error;
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  const subscriptionQuery = useQuery({
    queryKey: ['network-subscription', ownerContext?.organization_id],
    queryFn: fetchNetworkSubscription,
    enabled: !!ownerContext?.organization_id,
  });
  const {
    error: subscriptionError,
    refetch: retrySubscription,
  } = subscriptionQuery;

  useEffect(() => {
    if (!subscriptionError) return;
    toast.error('Unable to load subscription', {
      description: subscriptionError.message,
      action: {
        label: 'Retry',
        onClick: () => {
          void retrySubscription();
        },
      },
    });
  }, [retrySubscription, subscriptionError]);

  const {
    data: schoolsList,
    isLoading: schoolsLoading,
    error: schoolsQueryError,
    refetch: retrySchoolsQuery,
  } = useQuery({
    queryKey: ['owner-schools', ownerContext?.organization_id, searchQuery],
    queryFn: async () => {
      try {
        return await fetchDashboardSchools(searchQuery || undefined);
      } catch (error) {
        toast.error('Failed to load schools list');
        throw error;
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  const { data: networkMetrics, error: metricsQueryError, refetch: retryMetricsQuery } = useQuery({
    queryKey: ['network-metrics', ownerContext?.organization_id],
    queryFn: async () => {
      try {
        return await fetchDashboardMetrics();
      } catch (error) {
        prodConsole.warn('[OwnerDashboard] Metrics fetch failed:', error);
        throw error;
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  const isLoading =
    statsLoading || schoolsLoading || subscriptionQuery.isLoading;
  const subscription = subscriptionQuery.isError
    ? {
        plan_catalog: { display_name: SUBSCRIPTION_UNAVAILABLE_LABEL },
        current_period_end: undefined,
      }
    : subscriptionQuery.data;

  // A failed context read means the dependent queries never ran at all — their
  // absent data must be reported as a failure, not left to render as zeros.
  const statsError = contextError ?? statsQueryError ?? null;
  const schoolsError = contextError ?? schoolsQueryError ?? null;
  const metricsError = contextError ?? metricsQueryError ?? null;

  return {
    ownerContext,
    contextError: contextError ?? null,
    retryContext,
    networkStats,
    statsError,
    retryStats: contextError ? retryContext : retryStatsQuery,
    subscription,
    subscriptionError,
    retrySubscription,
    schoolsList,
    schoolsError,
    retrySchools: contextError ? retryContext : retrySchoolsQuery,
    networkMetrics,
    metricsError,
    retryMetrics: contextError ? retryContext : retryMetricsQuery,
    isLoading,
  };
}
