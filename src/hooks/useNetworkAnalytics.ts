/**
 * Hook for network owners to fetch organization-wide analytics
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";

export interface NetworkAnalytics {
  total_institutions: number;
  total_students: number;
  total_active_invoices: number;
  total_revenue_month: number;
  avg_attendance_rate: number;
  institutions: Array<{
    tenant_id: string;
    name: string;
    student_count: number;
    active_plan: string | null;
  }>;
}

export function useNetworkAnalytics(
  organizationId?: string,
  startDate?: Date,
  endDate?: Date
) {
  const { profile } = useAuth();

  return useQuery<NetworkAnalytics>({
    queryKey: ["network-analytics", organizationId, startDate, endDate],
    queryFn: async () => {
      if (!organizationId) {
        throw new Error("Organization ID is required");
      }

      const { data, error } = await supabase.rpc("get_network_analytics" as any, {
        p_organization_id: organizationId,
        p_start_date: startDate?.toISOString().split("T")[0] || undefined,
        p_end_date: endDate?.toISOString().split("T")[0] || undefined,
      });

      if (error) throw error;
      return data as unknown as NetworkAnalytics;
    },
    enabled: !!organizationId && !!profile,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useOrganizations() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["user-organizations", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("org_users")
        .select(`
          id,
          role,
          organization_id,
          organizations (
            id,
            name,
            currency,
            created_at,
            updated_at
          )
        `)
        .eq("user_id", user!.id);

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });
}

export function useOrganizationTenants(organizationId?: string) {
  return useQuery({
    queryKey: ["organization-tenants", organizationId],
    queryFn: async () => {
      if (!organizationId) return [];

      const { data, error } = await supabase
        .from("tenants")
        .select(`
          id,
          name,
          country_code,
          currency,
          institution_level,
          created_at,
          plan_instances (
            id,
            status,
            template_id,
            monthly_price,
            annual_price
          )
        `)
        .eq("organization_id", organizationId)
        .order("name");

      if (error) throw error;
      return data;
    },
    enabled: !!organizationId,
  });
}
