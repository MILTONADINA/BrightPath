import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { runHealthChecks } from "@/lib/data-health";
import { bulkImportStaff, bulkImportStudents } from "@/lib/csvParser";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
import { toImportHistoryPage, type ImportHistoryPage } from "@/lib/api/import-history";

const IMPORT_HISTORY_LIMIT = 10;

const EMPTY_IMPORT_PAGE: ImportHistoryPage = { rows: [], hasMore: false, nextCursor: null, total: 0 };

export function useImportHistory() {
  const { profile } = useAuth();
  const query = useInfiniteQuery({
    queryKey: ["import-history", profile?.tenant_id],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<ImportHistoryPage> => {
      if (!profile?.tenant_id) return EMPTY_IMPORT_PAGE;
      // INV-TRUTH-001: a transport/database failure is not proof that no
      // imports have ever run. Preserve the rejection for every renderer.
      // Keyset pages (INV-CONTRACT-035): rows are audit_logs rows, mapped once
      // into the table's shape; `after` is the previous page's opaque
      // `nextCursor`, so imports older than the newest page stay reachable.
      const after = pageParam ? `&after=${encodeURIComponent(pageParam)}` : "";
      const response = await backendApi.get(`/admin/import-history?limit=${IMPORT_HISTORY_LIMIT}${after}`);
      return toImportHistoryPage(response);
    },
    getNextPageParam: (last) => (last.hasMore ? last.nextCursor : null),
    enabled: !!profile?.tenant_id,
  });
  const pages = query.data?.pages;
  const lastPage = pages?.[pages.length - 1];
  return {
    ...query,
    data: pages?.flatMap((page) => page.rows),
    hasMore: query.hasNextPage,
    total: lastPage?.total ?? null,
    loadMore: query.fetchNextPage,
  };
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

      // The backend records import history only from a completed server job
      // (POST /data/import/log { job_id }); a client-run import has no job and
      // never authors its own outcome. Recorded gap (INV-CONTRACT-035): this
      // import is absent from GET /admin/import-history; its only trace is the
      // client-reported security event below.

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

      // See useStaffImport: no server job, so no client-authored history row.

      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "students.bulk_imported", entityType: "student_import", details: { total: data.length, success: result.success, failed: result.failed } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["import-history"] }); void queryClient.invalidateQueries({ queryKey: ["students"] }); },
  });
}
