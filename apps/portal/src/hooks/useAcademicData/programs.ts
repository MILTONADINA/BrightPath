/**
 * Programs hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/api/backend-api-client";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { Program, ProgramInsert, ApiError } from "./types";

export function usePrograms() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["programs", profile?.school_id],
    queryFn: async () => {
      const { data } = await backendApi.get("/academic/programs");
      return Array.isArray(data) ? (data as Program[]) : [];
    },
    enabled: !!profile?.school_id,
  });
}

export function useCreateProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<ProgramInsert, "school_id" | "tenant_id">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "programs");

      const { data: result } = await backendApi.post("/academic/programs", data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "program.created",
        entityType: "program",
        entityId: (result as { id?: string })?.id,
        details: { name: data.name, level: data.level },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program created successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to create program: ${err.message || "Unknown error"}`);
    },
  });
}

export function useUpdateProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Program> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "programs", id);

      const { data: result } = await backendApi.patch(`/academic/programs/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "program.updated",
        entityType: "program",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program updated successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update program: ${err.message || "Unknown error"}`);
    },
  });
}

export function useDeleteProgram() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "programs", id);

      await backendApi.delete(`/academic/programs/${id}`);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "program.deleted",
        entityType: "program",
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["programs"] });
      toast.success("Program deleted successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to delete program: ${err.message || "Unknown error"}`);
    },
  });
}
