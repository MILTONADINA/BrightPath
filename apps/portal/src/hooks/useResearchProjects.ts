/**
 * Research Projects Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchResearchProjects,
  fetchStaffSupervisors,
  fetchProgramEnrollments,
  saveResearchProject,
  deleteResearchProject,
  type ResearchProject,
  type StaffSupervisor,
  type ProgramEnrollment,
  type ResearchProjectInput,
} from "@/lib/api/admin";

export type { ResearchProject, StaffSupervisor, ProgramEnrollment, ResearchProjectInput };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * Hook to fetch research projects
 */
export function useResearchProjects() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["research-projects", profile?.tenant_id],
    queryFn: () => fetchResearchProjects(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch staff supervisors
 */
export function useStaffSupervisors() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["staff-supervisors", profile?.tenant_id],
    queryFn: () => fetchStaffSupervisors(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch program enrollments
 */
export function useProgramEnrollments() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["program-enrollments-dropdown", profile?.tenant_id],
    queryFn: () => fetchProgramEnrollments(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to save research project
 */
export function useSaveResearchProject(isEditing = false) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ data, existingId }: { data: ResearchProjectInput; existingId?: string }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      const action = existingId ? "update" : "create";
      await requirePermission(profile.id, action, "research_project", existingId);

      const result = await saveResearchProject(profile.tenant_id, data, existingId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: existingId ? "research_project.updated" : "research_project.created",
        entityType: "research_project",
        entityId: existingId,
        details: { title: data.title },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["research-projects"] });
      toast.success(isEditing ? "Project updated" : "Project created");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}

/**
 * Hook to delete research project
 */
export function useDeleteResearchProject() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      // Note: Delete usually requires fetching the item first to check permissions or tenant_id,
      // but here we assume deleteResearchProject handles RLS or basic checks.
      // We still do optimistic permission check if we had tenant_id in context easily accessible for "requirePermission",
      // but hook context "profile" might be null if not carefully checked.
      // Assuming profile is present since this is an admin hook.
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "research_project", id);

      const result = await deleteResearchProject(id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "research_project.deleted",
        entityType: "research_project",
        entityId: id,
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["research-projects"] });
      toast.success("Project deleted");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}
