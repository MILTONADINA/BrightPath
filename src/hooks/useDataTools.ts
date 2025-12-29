import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { runHealthChecks } from "@/lib/data-health";
import { bulkImportStaff, bulkImportStudents } from "@/lib/csvParser";

export function useImportHistory() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["import-history", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      // Use backend API for import history
      try {
        const response = await backendApi.get('/admin/import-history?limit=10');
        return response.data || [];
      } catch (error) {
        console.error('Failed to fetch import history:', error);
        return [];
      }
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
        // Use Edge Function for import history logging
        await supabase.functions.invoke('bulk-import-execute', {
          body: {
            action: 'log_history',
            import_type: 'staff',
            file_name: 'Manual Import',
            records_total: data.length,
            records_success: result.success,
            records_failed: result.failed,
          }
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
        // Use Edge Function for import history logging
        await supabase.functions.invoke('bulk-import-execute', {
          body: {
            action: 'log_history',
            import_type: 'students',
            file_name: 'Manual Import',
            records_total: data.length,
            records_success: result.success,
            records_failed: result.failed,
          }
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
