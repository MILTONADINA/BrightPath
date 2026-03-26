import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as enrollmentsApi from "@/lib/api/enrollments";
import * as financialApi from "@/lib/api/financial";
import * as gradesApi from "@/lib/api/grades";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export function useBulkEnrollStudents() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ studentIds, classSectionId, academicYearId }: {
      studentIds: string[]; classSectionId: string; academicYearId: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "enrollments");

      const result = await enrollmentsApi.bulkEnrollWithAuth(studentIds, classSectionId, academicYearId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "enrollments.bulk_created", entityType: "enrollment",
        details: { count: studentIds.length, classSectionId },
      });

      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      toast.success(`Successfully enrolled ${data.length} students`);
    },
    onError: (error: Error) => { toast.error(`Bulk enrollment failed: ${error.message}`); },
  });
}

export function useBulkGenerateInvoices() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ studentIds, termId, feeProfileIds, dueDate }: {
      studentIds: string[]; termId: string; feeProfileIds: string[]; dueDate: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "invoices");

      const result = await financialApi.bulkGenerateInvoices({ studentIds, termId, feeProfileIds, dueDate });

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "invoices.bulk_generated", entityType: "invoice",
        details: { count: studentIds.length, termId },
      });

      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success(`Successfully generated ${data.length} invoices`);
    },
    onError: (error: Error) => { toast.error(`Bulk invoice generation failed: ${error.message}`); },
  });
}

export function useBulkUpdateGrades() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ grades }: {
      grades: Array<{ id?: string; assessment_id: string; student_id: string; score: number; grade?: string; remarks?: string }>;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "grades");

      const result = await gradesApi.bulkUpdateGrades(grades);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "grades.bulk_updated", entityType: "grade",
        details: { count: grades.length, inserted: result.inserted.length, updated: result.updated.length },
      });

      return result;
    },
    onSuccess: ({ inserted, updated }) => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      const total = inserted.length + updated.length;
      toast.success(`Successfully saved ${total} grades`);
    },
    onError: (error: Error) => { toast.error(`Bulk grade update failed: ${error.message}`); },
  });
}

export function useBulkPromoteStudents() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ enrollmentIds, newClassSectionId, newAcademicYearId }: {
      enrollmentIds: string[]; newClassSectionId: string; newAcademicYearId: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "enrollments");

      const result = await enrollmentsApi.bulkPromoteWithAuth(enrollmentIds, newClassSectionId, newAcademicYearId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "enrollments.bulk_promoted", entityType: "enrollment",
        details: { count: enrollmentIds.length, newClassSectionId },
      });

      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["enrollments"] });
      toast.success(`Successfully promoted ${data.length} students`);
    },
    onError: (error: Error) => { toast.error(`Bulk promotion failed: ${error.message}`); },
  });
}
