/**
 * Terms hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { Term, TermInsert } from "./types";

export function useTerms(academicYearId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["terms", profile?.tenant_id, academicYearId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const params: Record<string, unknown> = {};
      if (academicYearId) params.academic_year_id = academicYearId;

      const { data } = await backendApi.get("/academic/terms", { params });
      return Array.isArray(data?.data) ? (data.data as Term[]) : [];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateTerm() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<TermInsert, "tenant_id">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "terms");

      // tenant_id is intentionally NOT sent — the backend stamps it from the
      // caller's JWT, and CreateTermDto rejects a client tenant_id under the
      // global ValidationPipe (forbidNonWhitelisted) with a 400.
      const { data: result } = await backendApi.post("/academic/terms", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "term.created",
        entityType: "term",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Term created successfully");
      void queryClient.invalidateQueries({ queryKey: ["terms"] });
    },
    onError: (error) => {
      toast.error(`Failed to create term: ${error.message}`);
    },
  });
}

export function useUpdateTerm() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Term> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "terms", id);

      const { data: result } = await backendApi.patch(`/academic/terms/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "term.updated",
        entityType: "term",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Term updated successfully");
      void queryClient.invalidateQueries({ queryKey: ["terms"] });
    },
    onError: (error) => {
      toast.error(`Failed to update term: ${error.message}`);
    },
  });
}

export function useDeleteTerm() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "terms", id);

      await backendApi.delete(`/academic/terms/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "term.deleted",
        entityType: "term",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      toast.success("Term deleted successfully");
      void queryClient.invalidateQueries({ queryKey: ["terms"] });
    },
    onError: (error) => {
      toast.error(`Failed to delete term: ${error.message}`);
    },
  });
}
