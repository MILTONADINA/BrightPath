import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { runHealthChecks } from "@/lib/data-health";
import { bulkImportStaff, bulkImportStudents } from "@/lib/csvParser";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { supabase } from "@/integrations/supabase/client";

export function useImportHistory() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["import-history", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      try { const response = await backendApi.get('/admin/import-history?limit=10'); return response.data || []; }
      catch { return []; }
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useDataHealthChecks() {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["data-health", profile?.tenant_id], queryFn: async () => { if (!profile?.tenant_id) return []; return await runHealthChecks(profile.tenant_id); }, enabled: !!profile?.tenant_id });
}

export function useStaffImport() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Record<string, unknown>[]) => {
      if (!profile?.id || !profile?.tenant_id || !profile?.school_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "staff_imports");
      const result = await bulkImportStaff(data);
      await supabase.functions.invoke('bulk-import-execute', {
        body: { action: 'log_history', import_type: 'staff', file_name: 'Manual Import', records_total: data.length, records_success: result.success, records_failed: result.failed }
      });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "staff.bulk_imported", entityType: "staff_import", details: { total: data.length, success: result.success, failed: result.failed } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["import-history"] }); queryClient.invalidateQueries({ queryKey: ["staff"] }); },
  });
}

export function useStudentsImport() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Record<string, unknown>[]) => {
      if (!profile?.id || !profile?.tenant_id || !profile?.school_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "student_imports");
      const result = await bulkImportStudents(data);
      await supabase.functions.invoke('bulk-import-execute', {
        body: { action: 'log_history', import_type: 'students', file_name: 'Manual Import', records_total: data.length, records_success: result.success, records_failed: result.failed }
      });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "students.bulk_imported", entityType: "student_import", details: { total: data.length, success: result.success, failed: result.failed } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["import-history"] }); queryClient.invalidateQueries({ queryKey: ["students"] }); },
  });
}
