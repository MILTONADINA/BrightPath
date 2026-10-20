import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { runHealthChecks } from "@/lib/data-health";
import { bulkImportStaff, bulkImportStudents } from "@/lib/csvParser";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import * as dataOps from "@/lib/api/data-ops";
import { prodConsole } from "@/lib/production-logger";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";

interface ImportHistoryRow {
  id: string;
  action: string;
  created_at: string;
  changes: Record<string, unknown> | null;
}

export function useImportHistory() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["import-history", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      // INV-TRUTH-001: a transport/database failure is not proof that no
      // imports have ever run. Preserve the rejection for every renderer.
      // Keyset page `{ success, data, meta }` (INV-CONTRACT-035): the rows are
      // `response.data`; `meta.hasMore` says older imports exist beyond the 10.
      const response = await backendApi.get<ImportHistoryRow[]>('/admin/import-history?limit=10');
      return response.data || [];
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

      const context = {
        userId: profile.id,
        tenantId: profile.tenant_id,
        schoolId: profile.school_id
      };

      const result = await bulkImportStaff(data, context);

      try {
        await dataOps.logImportExecution({
           action: 'log_history',
           import_type: 'staff',
           file_name: 'Manual Import',
           records_total: data.length,
           records_success: result.success,
           records_failed: result.failed
        });
      } catch (err) {
        prodConsole.warn("Failed to log import history:", err);
      }

      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "staff.bulk_imported", entityType: "staff_import", details: { total: data.length, success: result.success, failed: result.failed } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["import-history"] }); void queryClient.invalidateQueries({ queryKey: ["staff"] }); },
  });
}

export function useStudentsImport() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const { locale, isLoading: isTenantConfigLoading } = useTenantConfig();

  return useMutation({
    mutationFn: async (data: Record<string, unknown>[]) => {
      if (!profile?.id || !profile?.tenant_id || !profile?.school_id) throw new Error("Not authenticated");
      if (isTenantConfigLoading) throw new Error("Tenant calendar configuration is still loading");
      await requirePermission(profile.id, "create", "student_imports");

      const context = {
        userId: profile.id,
        tenantId: profile.tenant_id,
        schoolId: profile.school_id,
        // Resolve once at the hook boundary; every missing admission @db.Date
        // in this batch receives the same tenant day (INV-TIME-001/003).
        tenantDay: tenantToday(locale.timezone),
      };

      const result = await bulkImportStudents(data, context);

      try {
         await dataOps.logImportExecution({
            action: 'log_history',
            import_type: 'students',
            file_name: 'Manual Import',
            records_total: data.length,
            records_success: result.success,
            records_failed: result.failed
         });
      } catch (err) {
        prodConsole.warn("Failed to log import history:", err);
      }

      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "students.bulk_imported", entityType: "student_import", details: { total: data.length, success: result.success, failed: result.failed } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["import-history"] }); void queryClient.invalidateQueries({ queryKey: ["students"] }); },
  });
}
