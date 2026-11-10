/**
 * Enrollments - transfer, withdraw, bulk operations
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as enrollmentsApi from "@/lib/api/enrollments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
// Note: authApi referenced below (pre-existing pattern in original file)
import * as authApi from "@/lib/api/auth";
import { prodConsole } from "@/lib/production-logger";

/**
 * Transfer student to another class
 */
export function useTransferStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      enrollmentId,
      newClassId,
    }: {
      enrollmentId: string;
      newClassId: string;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "enrollments", enrollmentId);

      // Get old enrollment for audit
      const oldEnrollment = await enrollmentsApi.getEnrollmentById(enrollmentId, profile.tenant_id);

      if (!oldEnrollment) throw new Error("Original enrollment not found");

      // Atomic server-side transfer (POST /enrollments/:id/transfer) — no
      // separate complete pre-step; the service moves old→new in one transaction.
      const newEnrollment = await enrollmentsApi.createTransferEnrollment(
        enrollmentId,
        newClassId,
        oldEnrollment.grade_level_id,
        profile.tenant_id
      );

      if (!newEnrollment) {
        throw new Error('Failed to create new enrollment. You may not have permission to enroll students in this class.');
      }

      return newEnrollment;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      void queryClient.invalidateQueries({ queryKey: ["students"] });
      void queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Student transferred successfully");
    },
    onError: (error) => {
      toast.error(`Failed to transfer student: ${error.message}`);
    },
  });
}

/**
 * Withdraw student from class. POST /enrollments/:id/withdraw: the reason and
 * the effective day are required (FR-009) and the intent id (FR-003) names this
 * one decision, so the caller passes the reason and day the admin entered.
 */
export function useWithdrawEnrollment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ enrollmentId, reason, effectiveDate }: { enrollmentId: string; reason: string; effectiveDate: string }) => {
      const user = await authApi.getCurrentUser();
      if (!user) throw new Error("Not authenticated");

      const profile = await authApi.fetchUserProfile(user.id);
      if (!profile?.tenant_id) throw new Error("User profile is not fully loaded");

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(user.id, "update", "enrollments", enrollmentId);

      // Get enrollment data for audit
      const enrollment = await enrollmentsApi.getEnrollmentById(enrollmentId, profile.tenant_id);

      await enrollmentsApi.withdrawEnrollment(enrollmentId, reason, effectiveDate, crypto.randomUUID());

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "withdraw_enrollment",
        entity_type: "enrollment",
        entity_id: enrollmentId,
        old_values: enrollment ? { status: enrollment.status } : undefined,
        new_values: { status: "withdrawn" },
        metadata: {
          student_id: enrollment?.student_id,
          class_section_id: enrollment?.class_section_id,
        },
        user_id: user.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      void queryClient.invalidateQueries({ queryKey: ["students"] });
      void queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success("Student withdrawn from class");
    },
    onError: (error) => {
      toast.error(`Failed to withdraw student: ${error.message}`);
    },
  });
}

/**
 * Bulk enroll students
 */
export function useBulkEnroll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      studentIds,
      classSectionId,
      gradeLevelId,
      academicYearId,
    }: {
      studentIds: string[];
      classSectionId: string;
      gradeLevelId: string;
      academicYearId: string;
    }) => {
      const user = await authApi.getCurrentUser();
      if (!user) throw new Error("Not authenticated");

      const profile = await authApi.fetchUserProfile(user.id);
      if (!profile) throw new Error("Profile not found");
      if (!profile.tenant_id) throw new Error("Tenant ID not found");

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(user.id, "create", "enrollments");

      const data = await enrollmentsApi.bulkEnrollStudents(
        studentIds,
        classSectionId,
        gradeLevelId,
        academicYearId,
        profile.tenant_id
      );

      // Log audit event
      if (data && data.length > 0) {
        const { logAuditEvent } = await import("@/lib/audit/auditLogger");
        await logAuditEvent({
          action: "bulk_enroll_students",
          entity_type: "enrollment",
          metadata: {
            enrollment_count: data.length,
            class_section_id: classSectionId,
            academic_year_id: academicYearId,
            student_ids: studentIds,
          },
          user_id: user.id,
          tenant_id: profile.tenant_id,
        }).catch((err) => {
          prodConsole.error("Failed to log audit event:", err);
        });
      }

      return data;
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      void queryClient.invalidateQueries({ queryKey: ["students"] });
      void queryClient.invalidateQueries({ queryKey: ["enrollment_stats"] });
      toast.success(`${data?.length || 0} students enrolled successfully`);
    },
    onError: (error) => {
      toast.error(`Failed to enroll students: ${error.message}`);
    },
  });
}
