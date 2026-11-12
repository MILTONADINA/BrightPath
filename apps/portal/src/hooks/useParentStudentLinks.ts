/**
 * Parent-Student Links Hook
 * Manages explicit parent-student relationships with granular permissions
 */

import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import * as guardiansApi from "@/lib/api/guardians";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// Re-export types from API
export type { ParentStudentLink, ParentStudentLinkInsert, ParentStudentLinkWithProfile } from "@/lib/api/guardians";

function invalidateParentLinkQueries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ["parent_student_links"] }); // invalidateQueries does not reject by default
  // Parent dashboards use the hyphenated key. Invalidating the old underscore
  // spelling leaves a removed child visible from the five-minute cache.
  void queryClient.invalidateQueries({ queryKey: ["parent-children"] }); // invalidateQueries does not reject by default
}

/**
 * Get all parent-student links for a student
 */
export function useStudentParentLinks(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["parent_student_links", "student", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];
      return guardiansApi.fetchStudentParentLinks(studentId, profile.tenant_id);
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Get all parent-student links for a parent
 */
export function useParentStudentLinks(parentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["parent_student_links", "parent", parentId, profile?.tenant_id],
    queryFn: async () => {
      if (!parentId || !profile?.tenant_id) return [];
      return guardiansApi.fetchParentStudentLinks(parentId, profile.tenant_id);
    },
    enabled: !!parentId && !!profile?.tenant_id,
  });
}

/**
 * Create a parent-student link
 */
export function useCreateParentStudentLink() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: guardiansApi.ParentStudentLinkInsert) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "parent_student_links");

      // Check if link already exists
      const exists = await guardiansApi.checkParentStudentLinkExists(
        data.parent_id,
        data.student_id,
        profile.tenant_id
      );

      if (exists) {
        throw new Error("Parent-student relationship already exists");
      }

      // If this is marked as primary, unset other primary links for this student
      if (data.is_primary) {
        await guardiansApi.unsetPrimaryLinksForStudent(
          data.student_id,
          profile.tenant_id,
          data.parent_id
        );
      }

      const result = await guardiansApi.createParentStudentLink(
        data,
        profile.tenant_id,
        profile.id
      );

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_parent_student_link",
        entity_type: "parent_student_link",
        entity_id: result.id,
        metadata: {
          description: `Parent-student relationship created: ${data.relationship}`,
          parent_id: data.parent_id,
          student_id: data.student_id,
          relationship: data.relationship,
          is_primary: data.is_primary,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch(async (err) => {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      invalidateParentLinkQueries(queryClient);
      toast.success("Parent-student relationship created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create relationship: ${error.message}`);
    },
  });
}

/**
 * Update a parent-student link (permissions, primary status, etc.)
 */
export function useUpdateParentStudentLink() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<guardiansApi.ParentStudentLinkInsert>;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "parent_student_links", id);

      // When is_primary is set, the backend (updateStudentGuardianLink) atomically
      // unsets other primary contacts for the same student in one transaction, so no
      // separate client-side unset call is needed here.
      return guardiansApi.updateParentStudentLink(id, data, profile.tenant_id);
    },
    onSuccess: () => {
      invalidateParentLinkQueries(queryClient);
      toast.success("Relationship updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update relationship: ${error.message}`);
    },
  });
}

/**
 * Delete a parent-student link
 */
export function useDeleteParentStudentLink() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "delete", "parent_student_links", id);

      return guardiansApi.deleteParentStudentLink(id, profile.tenant_id);
    },
    onSuccess: () => {
      invalidateParentLinkQueries(queryClient);
      toast.success("Relationship removed");
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove relationship: ${error.message}`);
    },
  });
}
