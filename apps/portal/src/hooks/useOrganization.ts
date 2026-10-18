/**
 * Organization Hooks
 * 
 * Hooks for organization/multi-school management
 * Uses backendApi instead of direct Supabase access
 */

import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";

export interface OrgSchool {
  id: string;
  name: string;
  student_count: number;
  staff_count: number;
  status: string;
}

export interface OrgMetrics {
  totalSchools: number;
  totalStudents: number;
  totalStaff: number;
  activeSchools: number;
  schools: OrgSchool[];
}

/**
 * Hook for fetching organization metrics (multi-school dashboard)
 * Used by OrgAdminDashboard
 */
export function useOrgMetrics() {
  const { profile } = useAuth();
  
  return useQuery<OrgMetrics>({
    queryKey: ["org-admin-metrics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant");

      const response = await backendApi.get<OrgMetrics>('/organization/metrics');
      return response.data;
    },
    enabled: !!profile?.tenant_id,
    staleTime: 60000,
  });
}

export interface TenantOnboarding {
  tenant_id: string;
  tenant_name: string;
  created_at: string;
  completion_percent: number;
  status: "complete" | "in_progress" | "stalled";
  last_activity_at: string;
  completed_steps: string[];
  total_steps: number;
}

export interface TenantOnboardingPage {
  items: TenantOnboarding[];
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
}

/**
 * Hook for fetching tenant onboarding statuses
 * Used by OnboardingStatusTracker
 */
export function useTenantOnboardingStatus() {
  return useQuery<TenantOnboardingPage>({
    queryKey: ["platform-onboarding-status"],
    queryFn: async () => {
      const response = await backendApi.get<TenantOnboardingPage>('/organization/onboarding-status');
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
