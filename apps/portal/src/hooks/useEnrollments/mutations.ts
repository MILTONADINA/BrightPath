/**
 * Enrollments - basic mutations (create, update, delete)
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as enrollmentsApi from "@/lib/api/enrollments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { Enrollment } from "@/lib/api/enrollments";

type EnrollmentInsert = Omit<Enrollment, 'id' | 'created_at' | 'updated_at'>;

/**
 * Enroll a student in a class section
 */
export function useCreateEnrollment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<EnrollmentInsert, "tenant_id">) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "enrollments");

      // Check if student is already enrolled
      const existing = await enrollmentsApi.checkExistingEnrollment(
        data.student_id,
        data.class_section_id,
        data.academic_year_id,
        'active'
      );

      if (existing) {
        throw new Error("Student is already enrolled in this class for this academic year");
      }

      // Check class capacity
      const capacity = await enrollmentsApi.getClassCapacity(data.class_section_id, profile.tenant_id);
      if (capacity) {
        const count = await enrollmentsApi.getActiveEnrollmentCount(data.class_section_id, profile.tenant_id);
        if (count >= capacity) {
          throw new Error("Class is at full capacity");
        }
      }

      // Create enrollment
      const result = await enrollmentsApi.createEnrollmentWithTenant(
        {
          student_id: data.student_id,
          class_section_id: data.class_section_id,
          grade_level_id: data.grade_level_id ?? '',
          academic_year_id: data.academic_year_id,
          term_id: data.term_id,
          enrollment_date: data.enrollment_date,
        },
        profile.tenant_id
      );

      if (!result) {
        throw new Error('Failed to create enrollment. You may not have permission to enroll students in this class.');
      }

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_enrollment",
        entity_type: "enrollment",
        entity_id: result.id,
        metadata: {
          student_id: data.student_id,
          class_section_id: data.class_section_id,
          academic_year_id: data.academic_year_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Student enrolled successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to enroll student: ${error.message}`);
    },
  });
}

/**
 * Update enrollment status
 */
export function useUpdateEnrollment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: Partial<Enrollment>;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "enrollments", id);

      // Get old values for audit log
      const oldEnrollment = await enrollmentsApi.getEnrollmentById(id, profile.tenant_id);

      const result = await enrollmentsApi.updateEnrollmentById(id, profile.tenant_id, data);

      if (!result) throw new Error("Enrollment not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_enrollment",
        entity_type: "enrollment",
        entity_id: id,
        old_values: oldEnrollment ? { status: oldEnrollment.status } : undefined,
        new_values: { status: result.status },
        metadata: {
          student_id: oldEnrollment?.student_id,
          class_section_id: oldEnrollment?.class_section_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Enrollment updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update enrollment: ${error.message}`);
    },
  });
}

/**
 * Delete enrollment
 */
export function useDeleteEnrollment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "delete", "enrollments", id);

      // Get enrollment data before deletion for audit
      const enrollment = await enrollmentsApi.getEnrollmentById(id, profile.tenant_id);

      await enrollmentsApi.deleteEnrollmentById(id, profile.tenant_id);

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_enrollment",
        entity_type: "enrollment",
        entity_id: id,
        metadata: {
          student_id: enrollment?.student_id,
          class_section_id: enrollment?.class_section_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Enrollment deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete enrollment: ${error.message}`);
    },
  });
}
