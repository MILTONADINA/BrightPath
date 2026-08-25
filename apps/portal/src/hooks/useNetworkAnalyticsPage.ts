/**
 * Data fetching hooks for the NetworkAnalytics page
 * Extracts the 4 useQuery hooks + date range state from the god component
 *
 * INV-TRUTH-001: a failed read is never substituted with a plausible value.
 * Every query below rethrows on failure so react-query surfaces `error`, and
 * the page renders a distinct failure state instead of an all-zero report or
 * an empty list that reads as a genuine measurement.
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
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
  const { locale } = useTenantConfig();
  const today = tenantToday(locale.timezone);
  const [dateRange, setDateRange] = useState({
    start: `${today.slice(0, 4)}-01-01`,
    end: today,
  });

  // Get organization context
  const {
    data: ownerContext,
    error: contextError,
    refetch: refetchContext,
  } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      try {
        return await fetchOwnerContext();
      } catch (error) {
        toast.error("Failed to load organization context");
        throw error;
      }
    },
    enabled: !!user?.id,
  });

  const organizationId = ownerContext?.organization_id;

  // Get all schools in organization
  const {
    data: schools,
    error: schoolsError,
    refetch: refetchSchools,
  } = useQuery({
    queryKey: ["organization-schools", organizationId],
    queryFn: async () => {
      try {
        const list = await fetchSchoolsDirectoryList();
        return list.map((s) => ({ id: s.id, name: s.name }));
      } catch (error) {
        prodConsole.warn("[NetworkAnalytics] Failed to load schools list:", error);
        throw error;
      }
    },
    enabled: !!organizationId,
  });

  // A failure upstream of a query means that query never ran — its absent data
  // must be reported as a failure too, not as a zero/empty result.
  const upstreamError = contextError ?? schoolsError ?? null;
  const refetchUpstream = contextError ? refetchContext : refetchSchools;

  // Inter-school comparison data
  const {
    data: schoolComparison,
    isLoading: comparisonLoading,
    error: comparisonQueryError,
    refetch: refetchComparison,
  } = useQuery({
    queryKey: ["school-comparison", organizationId, dateRange],
    queryFn: async (): Promise<SchoolComparisonData[]> => {
      try {
        return await fetchSchoolComparison(dateRange);
      } catch (error) {
        toast.error("Failed to load school comparison data");
        throw error;
      }
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  // Aggregated reporting
  const {
    data: aggregatedReport,
    isLoading: reportLoading,
    error: reportQueryError,
    refetch: refetchReport,
  } = useQuery({
    queryKey: ["aggregated-report", organizationId, dateRange],
    queryFn: async (): Promise<AggregatedReportData> => {
      try {
        return await fetchAggregatedReport(dateRange);
      } catch (error) {
        toast.error("Failed to load aggregated report");
        throw error;
      }
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  // Shared resources
  const {
    data: sharedResources,
    isLoading: resourcesLoading,
    error: resourcesQueryError,
    refetch: refetchResources,
  } = useQuery({
    queryKey: ["shared-resources", organizationId],
    queryFn: async (): Promise<SharedResourceData[]> => {
      try {
        return await fetchSharedResources();
      } catch (error) {
        prodConsole.warn("[NetworkAnalytics] Failed to load shared resources:", error);
        throw error;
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
    comparisonError: upstreamError ?? comparisonQueryError ?? null,
    reportError: upstreamError ?? reportQueryError ?? null,
    resourcesError: upstreamError ?? resourcesQueryError ?? null,
    refetchComparison: upstreamError ? refetchUpstream : refetchComparison,
    refetchReport: upstreamError ? refetchUpstream : refetchReport,
    refetchResources: upstreamError ? refetchUpstream : refetchResources,
  };
}
