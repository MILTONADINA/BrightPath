/**
 * Impersonation Audit Hooks
 *
 * Provides admin access to impersonation history for security auditing.
 * Part of Phase 4.2 Security Hardening.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// ============================================
// Types
// ============================================

export interface ImpersonationLog {
  id: string;
  tenant_id: string;
  impersonator_id: string;
  impersonated_id: string;
  reason?: string;
  started_at: string;
  ended_at?: string;
  ip_address?: string;
  user_agent?: string;
  actions_performed?: string[];
  // Joined data
  impersonator?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
  };
  impersonated?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
  };
}

export interface ImpersonationStats {
  totalSessions: number;
  activeSessions: number;
  uniqueImpersonators: number;
  uniqueImpersonated: number;
  averageDuration: number;
  topImpersonators: { id: string; name: string; count: number }[];
}

// ============================================
// Hooks
// ============================================

/**
 * Fetch impersonation logs with filters
 */
export function useImpersonationAudit(filters?: {
  startDate?: string;
  endDate?: string;
  impersonatorId?: string;
  impersonatedId?: string;
  isActive?: boolean;
  limit?: number;
}) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["impersonation-audit", profile?.tenant_id, filters],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      if (profile.role !== "super_admin" && profile.role !== "admin") {
        throw new Error("Insufficient permissions");
      }

      let query = supabase
        .from("impersonation_logs")
        .select(
          `
          *,
          impersonator:profiles!impersonator_id(id, first_name, last_name, email, role),
          impersonated:profiles!impersonated_id(id, first_name, last_name, email, role)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("started_at", { ascending: false });

      if (filters?.startDate) {
        query = query.gte("started_at", filters.startDate);
      }
      if (filters?.endDate) {
        query = query.lte("started_at", filters.endDate);
      }
      if (filters?.impersonatorId) {
        query = query.eq("impersonator_id", filters.impersonatorId);
      }
      if (filters?.impersonatedId) {
        query = query.eq("impersonated_id", filters.impersonatedId);
      }
      if (filters?.isActive === true) {
        query = query.is("ended_at", null);
      }
      if (filters?.isActive === false) {
        query = query.not("ended_at", "is", null);
      }
      if (filters?.limit) {
        query = query.limit(filters.limit);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ImpersonationLog[];
    },
    enabled:
      !!profile?.tenant_id &&
      ["super_admin", "admin"].includes(profile?.role || ""),
  });
}

/**
 * Get impersonation statistics
 */
export function useImpersonationStats(period: "7d" | "30d" | "90d" = "30d") {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["impersonation-stats", profile?.tenant_id, period],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      const periodDays = period === "7d" ? 7 : period === "30d" ? 30 : 90;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - periodDays);

      const { data: logs, error } = await supabase
        .from("impersonation_logs")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .gte("started_at", startDate.toISOString());

      if (error) throw error;

      const activeSessions = logs?.filter((l) => !l.ended_at) || [];
      const completedSessions = logs?.filter((l) => l.ended_at) || [];

      // Calculate average duration for completed sessions
      let avgDuration = 0;
      if (completedSessions.length > 0) {
        const totalDuration = completedSessions.reduce((sum, l) => {
          const start = new Date(l.started_at).getTime();
          const end = new Date(l.ended_at!).getTime();
          return sum + (end - start);
        }, 0);
        avgDuration = totalDuration / completedSessions.length / 1000 / 60; // in minutes
      }

      // Count by impersonator
      const impersonatorCounts = (logs || []).reduce((acc, l) => {
        acc[l.impersonator_id] = (acc[l.impersonator_id] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const stats: ImpersonationStats = {
        totalSessions: logs?.length || 0,
        activeSessions: activeSessions.length,
        uniqueImpersonators: new Set(logs?.map((l) => l.impersonator_id)).size,
        uniqueImpersonated: new Set(logs?.map((l) => l.impersonated_id)).size,
        averageDuration: Math.round(avgDuration),
        topImpersonators: Object.entries(impersonatorCounts)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 5)
          .map(([id, count]) => ({ id, name: "", count })),
      };

      return stats;
    },
    enabled:
      !!profile?.tenant_id &&
      ["super_admin", "admin"].includes(profile?.role || ""),
  });
}

/**
 * End an active impersonation session (force logout)
 */
export function useEndImpersonation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (logId: string) => {
      const { error } = await supabase
        .from("impersonation_logs")
        .update({ ended_at: new Date().toISOString() })
        .eq("id", logId)
        .is("ended_at", null);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["impersonation-audit"] });
      queryClient.invalidateQueries({ queryKey: ["impersonation-stats"] });
      toast.success("Impersonation session ended");
    },
    onError: (error: Error) => {
      toast.error(`Failed to end session: ${error.message}`);
    },
  });
}

/**
 * Log an impersonation action
 */
export function useLogImpersonationAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      logId,
      action,
    }: {
      logId: string;
      action: string;
    }) => {
      // Get current actions
      const { data: log, error: fetchError } = await supabase
        .from("impersonation_logs")
        .select("actions_performed")
        .eq("id", logId)
        .single();

      if (fetchError) throw fetchError;

      const currentActions = (log?.actions_performed || []) as string[];
      const newActions = [
        ...currentActions,
        `${new Date().toISOString()}: ${action}`,
      ];

      const { error } = await supabase
        .from("impersonation_logs")
        .update({ actions_performed: newActions })
        .eq("id", logId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["impersonation-audit"] });
    },
  });
}
