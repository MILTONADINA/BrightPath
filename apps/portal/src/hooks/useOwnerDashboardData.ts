/**
 * Hook for Owner Dashboard data queries
 * Extracted from OwnerDashboard page
 */

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchOwnerContext,
  fetchNetworkStats,
  fetchNetworkSubscription,
  fetchDashboardSchools,
  fetchDashboardMetrics,
} from "@/lib/api/owner";
import { prodConsole } from "@/lib/production-logger";

export function useOwnerDashboardData(searchQuery: string) {
  const { user } = useAuth();

  const { data: ownerContext } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      try {
        return await fetchOwnerContext();
      } catch {
        toast.error("Failed to load organization context");
        return null;
      }
    },
    enabled: !!user?.id,
  });

  const { data: networkStats, isLoading: statsLoading } = useQuery({
    queryKey: ["network-stats", ownerContext?.organization_id],
    queryFn: async () => {
      try {
        return await fetchNetworkStats();
      } catch {
        toast.error("Failed to load network stats");
        return { totalSchools: 0, totalStudents: 0, totalStaff: 0 };
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  const { data: subscription } = useQuery({
    queryKey: ["network-subscription", ownerContext?.organization_id],
    queryFn: async () => {
      try {
        return await fetchNetworkSubscription();
      } catch (error) {
        prodConsole.warn("[OwnerDashboard] Subscription fetch failed:", error);
        return null;
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  const { data: schoolsList, isLoading: schoolsLoading } = useQuery({
    queryKey: ["owner-schools", ownerContext?.organization_id, searchQuery],
    queryFn: async () => {
      try {
        return await fetchDashboardSchools(searchQuery || undefined);
      } catch {
        toast.error("Failed to load schools list");
        return [];
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  const { data: networkMetrics } = useQuery({
    queryKey: ["network-metrics", ownerContext?.organization_id],
    queryFn: async () => {
      try {
        return await fetchDashboardMetrics();
      } catch (error) {
        prodConsole.warn("[OwnerDashboard] Metrics fetch failed:", error);
        return null;
      }
    },
    enabled: !!ownerContext?.organization_id,
  });

  const isLoading = statsLoading || schoolsLoading;

  return {
    ownerContext,
    networkStats,
    subscription,
    schoolsList,
    networkMetrics,
    isLoading,
  };
}
