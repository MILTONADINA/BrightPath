/**
 * Programs Management Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchProgramsWithDetails,
  fetchProgramEnrollmentCounts,
  saveProgramWithDetails,
  deleteProgram,
  type ProgramDetail,
  type ProgramFormData,
} from "@/lib/api/admin";

export type { ProgramDetail, ProgramFormData };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * Hook to fetch programs with details
 */
export function useProgramsWithDetails() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["programs", profile?.tenant_id],
    queryFn: () => fetchProgramsWithDetails(profile!.school_id!),
    enabled: !!profile?.school_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch program enrollment counts
 */
export function useProgramEnrollmentCounts() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["program-enrollments", profile?.tenant_id],
    queryFn: () => fetchProgramEnrollmentCounts(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to save program
 */
export function useSaveProgram(isEditing = false) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ data, existingId }: { data: ProgramFormData; existingId?: string }) => {
      if (!profile?.tenant_id || !profile?.school_id || !profile?.id) throw new Error("Not authenticated");

      const action = existingId ? "update" : "create";
      await requirePermission(profile.id, action, "program", existingId);

      const result = await saveProgramWithDetails(profile.tenant_id, profile.school_id, data, existingId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: existingId ? "program.updated" : "program.created",
        entityType: "program",
        entityId: existingId,
        details: { name: data.program_name, type: data.program_type },
      });

      return result;
    },
    onSuccess: () => {
      toast.success(isEditing ? "Program updated" : "Program created");
      return queryClient.invalidateQueries({ queryKey: ["programs"] });
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

/**
 * Hook to delete program
 */
export function useDeleteProgram() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "program", id);

      const result = await deleteProgram(id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "program.deleted",
        entityType: "program",
        entityId: id,
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Program deleted");
      return queryClient.invalidateQueries({ queryKey: ["programs"] });
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}
