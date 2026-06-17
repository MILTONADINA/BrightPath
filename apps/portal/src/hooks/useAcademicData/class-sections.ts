/**
 * Class Sections hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { ClassSectionWithProgram } from "@/types/database";
import type { ClassSection, ClassSectionInsert, ApiError } from "./types";

export function useClassSections(programId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_sections", profile?.tenant_id, programId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const params: Record<string, unknown> = {};
      if (programId) params.program_id = programId;

      // GET /classes returns a paginated `{ data, meta }` envelope (after the
      // backendApi client strips the outer `{ success, data }`), not a plain
      // array. Unwrap the inner array; mirrors lib/api/student-import.ts.
      const { data } = await backendApi.get<
        ClassSectionWithProgram[] | { data?: ClassSectionWithProgram[] }
      >("/classes", { params });
      if (Array.isArray(data)) return data;
      return (data?.data ?? []) as ClassSectionWithProgram[];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<ClassSectionInsert, "tenant_id">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "class_sections");

      const { data: result } = await backendApi.post("/classes", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "class_section.created",
        entityType: "class_section",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section created successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to create class section: ${err.message || "Unknown error"}`);
    },
  });
}

export function useUpdateClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<ClassSection> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "class_sections", id);

      const { data: result } = await backendApi.patch(`/classes/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "class_section.updated",
        entityType: "class_section",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section updated successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update class section: ${err.message || "Unknown error"}`);
    },
  });
}

export function useDeleteClassSection() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "class_sections", id);

      await backendApi.delete(`/classes/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "class_section.deleted",
        entityType: "class_section",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["class_sections"] });
      toast.success("Class section deleted successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to delete class section: ${err.message || "Unknown error"}`);
    },
  });
}
