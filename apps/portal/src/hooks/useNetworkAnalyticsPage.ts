/**
 * Data fetching hooks for the NetworkAnalytics page
 * Extracts the 4 useQuery hooks + date range state from the god component
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import {
  fetchOwnerContext,
  fetchSchoolComparison,
  fetchAggregatedReport,
  fetchSharedResources,
  fetchSchoolsDirectoryList,
  type SchoolComparisonData,
  type AggregatedReportData,
  type SharedResourceData,
} from "@/lib/api/owner";

export type { SchoolComparisonData, AggregatedReportData, SharedResourceData };

export function useNetworkAnalyticsPage() {
  const { user } = useAuth();
  const [dateRange, setDateRange] = useState({
    start: format(new Date(new Date().getFullYear(), 0, 1), "yyyy-MM-dd"),
    end: format(new Date(), "yyyy-MM-dd"),
  });

  // Get organization context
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

  const organizationId = ownerContext?.organization_id;

  // Get all schools in organization
  const { data: schools } = useQuery({
    queryKey: ["organization-schools", organizationId],
    queryFn: async () => {
      try {
        const list = await fetchSchoolsDirectoryList();
        return list.map((s) => ({ id: s.id, name: s.name }));
      } catch (error) {
        prodConsole.warn("[NetworkAnalytics] Failed to load schools list:", error);
        return [];
      }
    },
    enabled: !!organizationId,
  });

  // Inter-school comparison data
  const { data: schoolComparison, isLoading: comparisonLoading } = useQuery({
    queryKey: ["school-comparison", organizationId, dateRange],
    queryFn: async (): Promise<SchoolComparisonData[]> => {
      try {
        return await fetchSchoolComparison(dateRange);
      } catch {
        toast.error("Failed to load school comparison data");
        return [];
      }
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  // Aggregated reporting
  const { data: aggregatedReport, isLoading: reportLoading } = useQuery({
    queryKey: ["aggregated-report", organizationId, dateRange],
    queryFn: async (): Promise<AggregatedReportData> => {
      try {
        return await fetchAggregatedReport(dateRange);
      } catch {
        toast.error("Failed to load aggregated report");
        return {
          total_schools: 0,
          total_students: 0,
          total_staff: 0,
          total_revenue: 0,
          avg_collection_rate: 0,
          avg_attendance_rate: 0,
          avg_gpa: 0,
          enrollment_trend: [],
          revenue_trend: [],
        };
      }
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  // Shared resources
  const { data: sharedResources, isLoading: resourcesLoading } = useQuery({
    queryKey: ["shared-resources", organizationId],
    queryFn: async (): Promise<SharedResourceData[]> => {
      try {
        return await fetchSharedResources();
      } catch (error) {
        prodConsole.warn("[NetworkAnalytics] Failed to load shared resources:", error);
        return [];
      }
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  const isLoading = comparisonLoading || reportLoading || resourcesLoading;

  return {
    dateRange,
    setDateRange,
    schools,
    schoolComparison,
    aggregatedReport,
    sharedResources,
    isLoading,
    comparisonLoading,
    reportLoading,
    resourcesLoading,
  };
}
