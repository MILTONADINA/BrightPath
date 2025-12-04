/**
 * Parent-Student Links Hook
 * Manages explicit parent-student relationships with granular permissions
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface ParentStudentLink {
  id: string;
  parent_id: string;
  student_id: string;
  tenant_id: string;
  relationship: "mother" | "father" | "guardian" | "other";
  is_primary: boolean;
  can_view_grades: boolean;
  can_view_attendance: boolean;
  can_view_fees: boolean;
  can_make_payments: boolean;
  created_at: string;
  updated_at: string;
}

export interface ParentStudentLinkInsert {
  parent_id: string;
  student_id: string;
  relationship: "mother" | "father" | "guardian" | "other";
  is_primary?: boolean;
  can_view_grades?: boolean;
  can_view_attendance?: boolean;
  can_view_fees?: boolean;
  can_make_payments?: boolean;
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

      const { data, error } = await supabase
        .from("parent_student_links")
        .select(`
          *,
          profiles!parent_student_links_parent_id_fkey(
            id,
            full_name,
            email,
            phone
          )
        `)
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .order("is_primary", { ascending: false })
        .order("created_at", { ascending: true });

      if (error) throw error;
      return (data || []) as (ParentStudentLink & { profiles: { id: string; full_name: string; email: string; phone: string | null } })[];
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

      const { data, error } = await supabase
        .from("parent_student_links")
        .select(`
          *,
          students!parent_student_links_student_id_fkey(
            id,
            admission_number,
            status,
            profiles!inner(
              id,
              full_name,
              email,
              phone
            )
          )
        `)
        .eq("parent_id", parentId)
        .eq("tenant_id", profile.tenant_id)
        .order("is_primary", { ascending: false })
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data || [];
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
    mutationFn: async (data: ParentStudentLinkInsert) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "parent_student_links");

      // Check if link already exists
      const { data: existing } = await supabase
        .from("parent_student_links")
        .select("id")
        .eq("parent_id", data.parent_id)
        .eq("student_id", data.student_id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (existing) {
        throw new Error("Parent-student relationship already exists");
      }

      // If this is marked as primary, unset other primary links for this student
      if (data.is_primary) {
        await supabase
          .from("parent_student_links")
          .update({ is_primary: false })
          .eq("student_id", data.student_id)
          .eq("tenant_id", profile.tenant_id)
          .neq("parent_id", data.parent_id);
      }

      const { data: result, error } = await supabase
        .from("parent_student_links")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
          created_by: profile.id,
          is_primary: data.is_primary ?? false,
          can_view_grades: data.can_view_grades ?? true,
          can_view_attendance: data.can_view_attendance ?? true,
          can_view_fees: data.can_view_fees ?? true,
          can_make_payments: data.can_make_payments ?? true,
        })
        .select()
        .single();

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_parent_student_link",
        entity_type: "parent_student_link",
        entity_id: result.id,
        description: `Parent-student relationship created: ${data.relationship}`,
        metadata: {
          parent_id: data.parent_id,
          student_id: data.student_id,
          relationship: data.relationship,
          is_primary: data.is_primary,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent_student_links"] });
      queryClient.invalidateQueries({ queryKey: ["parent_children"] });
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
      data: Partial<ParentStudentLinkInsert>;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "parent_student_links", id);

      // If setting as primary, unset other primary links
      if (data.is_primary) {
        const { data: link } = await supabase
          .from("parent_student_links")
          .select("student_id")
          .eq("id", id)
          .eq("tenant_id", profile.tenant_id)
          .single();

        if (link?.student_id) {
          await supabase
            .from("parent_student_links")
            .update({ is_primary: false })
            .eq("student_id", link.student_id)
            .eq("tenant_id", profile.tenant_id)
            .neq("id", id);
        }
      }

      const { data: result, error } = await supabase
        .from("parent_student_links")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .single();

      if (error) throw error;
      if (!result) throw new Error("Parent-student link not found");

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent_student_links"] });
      queryClient.invalidateQueries({ queryKey: ["parent_children"] });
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

      const { error } = await supabase
        .from("parent_student_links")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent_student_links"] });
      queryClient.invalidateQueries({ queryKey: ["parent_children"] });
      toast.success("Relationship removed");
    },
    onError: (error: Error) => {
      toast.error(`Failed to remove relationship: ${error.message}`);
    },
  });
}

