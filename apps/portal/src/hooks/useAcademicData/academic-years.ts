/**
 * Academic Years hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { AcademicYear, AcademicYearInsert, ApiError } from "./types";

export function useAcademicYears() {
  const { profile } = useAuth(); // authentication is handled via session, but we keep profile for consistency check if needed

  return useQuery({
    queryKey: ["academic_years", profile?.school_id],
    queryFn: async () => {
      // We can rely on backendApi scoped queries, but keeping enable check is good
      const { data } = await backendApi.get("/academic/years");
      return Array.isArray(data) ? (data as AcademicYear[]) : [];
    },
    enabled: !!profile?.school_id, // Keep enabled check to ensure we have context
  });
}

export function useCreateAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (
      data: Omit<AcademicYearInsert, "tenant_id" | "school_id">
    ) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Missing tenant information");
      }

      await requirePermission(profile.id, "create", "academic_years");

      // The backend CreateAcademicYearDto has no `school_id` (the controller
      // derives tenant from the JWT and rejects unknown keys via
      // forbidNonWhitelisted). It also requires `status`. Build an explicit
      // payload — never spread the form object — so we send exactly the DTO
      // shape: name, start_date, end_date, is_current, status, tenant_id.
      const payload = {
        name: data.name,
        start_date: data.start_date,
        end_date: data.end_date,
        is_current: data.is_current ?? false,
        status: "active",
        tenant_id: profile.tenant_id,
      };
      const { data: result } = await backendApi.post("/academic/years", payload);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "academic_year.created",
        entityType: "academic_year",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Academic year created successfully");
      return queryClient.invalidateQueries({ queryKey: ["academic_years"] });
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to create academic year: ${err.message || "Unknown error"}`);
    },
  });
}

export function useUpdateAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AcademicYear> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("User profile not loaded");

      await requirePermission(profile.id, "update", "academic_years", id);

      const { data: result } = await backendApi.patch(`/academic/years/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "academic_year.updated",
        entityType: "academic_year",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Academic year updated successfully");
      return queryClient.invalidateQueries({ queryKey: ["academic_years"] });
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update academic year: ${err.message || "Unknown error"}`);
    },
  });
}

export function useDeleteAcademicYear() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("User profile not loaded");

      await requirePermission(profile.id, "delete", "academic_years", id);

      await backendApi.delete(`/academic/years/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "academic_year.deleted",
        entityType: "academic_year",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      toast.success("Academic year deleted successfully");
      return queryClient.invalidateQueries({ queryKey: ["academic_years"] });
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to delete academic year: ${err.message || "Unknown error"}`);
    },
  });
}
