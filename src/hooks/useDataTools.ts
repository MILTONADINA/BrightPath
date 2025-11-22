import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { runHealthChecks } from "@/lib/data-health";
import { bulkImportStaff, bulkImportStudents } from "@/lib/csvParser";

export function useImportHistory() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["import-history", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data, error } = await supabase
        .from("import_history")
        .select(`
          id,
          import_type,
          file_name,
          records_total,
          records_success,
          records_failed,
          status,
          started_at,
          completed_at
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("started_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useDataHealthChecks() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["data-health", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return await runHealthChecks(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useStaffImport() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>[]) => {
      const result = await bulkImportStaff(data);
      if (profile?.tenant_id && profile?.school_id) {
        await supabase.from("import_history").insert({
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
          user_id: profile.id,
          import_type: "staff",
          file_name: "Manual Import",
          records_total: data.length,
          records_success: result.success,
          records_failed: result.failed,
          records_duplicates: 0,
          status: result.failed === 0 ? "completed" : "partial",
          completed_at: new Date().toISOString(),
        });
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["import-history"] });
      queryClient.invalidateQueries({ queryKey: ["staff"] });
    },
  });
}

export function useStudentsImport() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>[]) => {
      const result = await bulkImportStudents(data);
      if (profile?.tenant_id && profile?.school_id) {
        await supabase.from("import_history").insert({
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
          user_id: profile.id,
          import_type: "students",
          file_name: "Manual Import",
          records_total: data.length,
          records_success: result.success,
          records_failed: result.failed,
          records_duplicates: 0,
          status: result.failed === 0 ? "completed" : "partial",
          completed_at: new Date().toISOString(),
        });
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["import-history"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
    },
  });
}
