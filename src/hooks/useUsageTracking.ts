import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";

export interface UsageData {
  seats_used?: number;
  staff_count?: number;
  sms_sent?: number;
  whatsapp_sent?: number;
  storage_used_mb?: number;
  storage_gb?: number;
  api_calls?: number;
}

export function useUsageTracking() {
  const { profile } = useAuth();

  // Get current usage for the tenant
  const { data: currentUsage, isLoading } = useQuery({
    queryKey: ["current-usage", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Get latest snapshot
      const { data: snapshot, error } = await supabase
        .from("usage_snapshots_daily")
        .select(`
          id,
          tenant_id,
          snapshot_date,
          seats_used,
          sms_sent,
          whatsapp_sent,
          storage_gb,
          api_calls,
          created_at
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("snapshot_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      // If no snapshot, compute real-time usage
      if (!snapshot) {
        const [students, staff, smsToday, whatsappToday] = await Promise.all([
          // Count active students
          supabase
            .from("students")
            .select("id", { count: "exact", head: true })
            .eq("status", "active")
            .then((r) => r.count || 0),

          // Count staff
          supabase
            .from("user_roles")
            .select("user_id", { count: "exact", head: true })
            .in("role", ["teacher", "admin", "principal"])
            .then((r) => r.count || 0),

          // Count SMS today
          supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("tenant_id", profile.tenant_id)
            .eq("channel", "sms")
            .gte("created_at", new Date().toISOString().split("T")[0])
            .then((r) => r.count || 0),

          // Count WhatsApp today
          supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("tenant_id", profile.tenant_id)
            .eq("channel", "whatsapp")
            .gte("created_at", new Date().toISOString().split("T")[0])
            .then((r) => r.count || 0),
        ]);

        return {
          seats_used: students,
          staff_count: staff,
          sms_sent: smsToday,
          whatsapp_sent: whatsappToday,
          storage_used_mb: 0, // Mapped from storage_gb if needed
          api_calls: 0,
        };
      }

      return snapshot;
    },
    enabled: !!profile?.tenant_id,
  });

  const trackUsage = async (metric: "sms" | "whatsapp" | "api_call") => {
    // This could be expanded to track real-time usage increments
  };

  return {
    currentUsage,
    isLoading,
    trackUsage,
  };
}
