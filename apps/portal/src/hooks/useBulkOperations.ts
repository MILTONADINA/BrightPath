import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as enrollmentsApi from "@/lib/api/enrollments";
import * as financialApi from "@/lib/api/financial";
import * as gradesApi from "@/lib/api/grades";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import {
  isStaleGradeBaseVersion,
  STALE_GRADE_WRITE_MESSAGE,
} from "@/lib/api/grades/grade-base-version";

export function useBulkEnrollStudents() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ studentIds, classSectionId, gradeLevelId, academicYearId }: {
      studentIds: string[]; classSectionId: string; gradeLevelId: string; academicYearId: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "enrollments");

      const result = await enrollmentsApi.bulkEnrollWithAuth(studentIds, classSectionId, gradeLevelId, academicYearId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "enrollments.bulk_created", entityType: "enrollment",
        details: { requested: studentIds.length, committed: result.success, failed: result.failed, classSectionId },
      });

      return result;
    },
    onSuccess: (data) => {
      if (data.failed > 0) toast.warning(`${data.success} enrolled; ${data.failed} need attention`);
      else toast.success(`Successfully enrolled ${data.success} students`);
      void queryClient.invalidateQueries({ queryKey: ["enrollments"] });
    },
    onError: (error: Error) => { toast.error(`Bulk enrollment failed: ${error.message}`); },
  });
}

export function useBulkGenerateInvoices() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ studentIds, academicYearId, termId, feeStructureIds, dueDate }: {
      studentIds: string[]; academicYearId: string; termId?: string; feeStructureIds: string[]; dueDate: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "invoices");

      // Body matches BulkInvoiceDto exactly: academicYearId + feeStructureIds are
      // required, termId is optional. Any extra key would be rejected by the
      // backend's forbidNonWhitelisted ValidationPipe (400).
      const result = await financialApi.bulkGenerateInvoices({ studentIds, academicYearId, termId, feeStructureIds, dueDate });

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "invoices.bulk_generated", entityType: "invoice",
        details: { requested: studentIds.length, committed: result.success, failed: result.failed, academicYearId, termId },
      });

      return result;
    },
    onSuccess: (data) => {
      if (data.failed > 0) toast.warning(`${data.success} invoices generated; ${data.failed} need attention`);
      else toast.success(`Successfully generated ${data.success} invoices`);
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
    },
    onError: (error: Error) => { toast.error(`Bulk invoice generation failed: ${error.message}`); },
  });
}

export function useBulkUpdateGrades() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ grades }: {
      grades: Array<Omit<gradesApi.BulkGradeUpdate, "tenant_id">>;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "grades");

      // Stamp the caller's tenant_id so each element passes BulkGradesArrayPipe's
      // CreateGradeDto validation (the backend re-scopes to the caller's tenant).
      const tenantId = profile.tenant_id;
      const result = await gradesApi.bulkUpdateGrades(
        grades.map((g) => ({ ...g, tenant_id: tenantId })),
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "grades.bulk_updated", entityType: "grade",
        details: { count: grades.length, saved: result.success, failed: result.failed },
      });

      return result;
    },
    onSuccess: ({ success }) => {
      toast.success(`Successfully saved ${success} grades`);
      void queryClient.invalidateQueries({ queryKey: ["grades"] });
    },
    onError: (error: Error) => {
      if (isStaleGradeBaseVersion(error)) {
        // Nothing was written: refetch the rows the editor shows and say so.
        void queryClient.invalidateQueries({ queryKey: ["grades"] });
        toast.error(STALE_GRADE_WRITE_MESSAGE);
        return;
      }
      toast.error(`Bulk grade update failed: ${error.message}`);
    },
  });
}

export function useBulkPromoteStudents() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ enrollmentIds, newClassSectionId, newGradeLevelId, newAcademicYearId }: {
      enrollmentIds: string[]; newClassSectionId: string; newGradeLevelId: string; newAcademicYearId: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "enrollments");

      const result = await enrollmentsApi.bulkPromoteWithAuth(enrollmentIds, newClassSectionId, newGradeLevelId, newAcademicYearId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "enrollments.bulk_promoted", entityType: "enrollment",
        details: { requested: enrollmentIds.length, committed: result.success, failed: result.failed, newClassSectionId },
      });

      return result;
    },
    onSuccess: (data) => {
      if (data.failed > 0) toast.warning(`${data.success} promoted; ${data.failed} need attention`);
      else toast.success(`Successfully promoted ${data.success} students`);
      void queryClient.invalidateQueries({ queryKey: ["enrollments"] });
    },
    onError: (error: Error) => { toast.error(`Bulk promotion failed: ${error.message}`); },
  });
}
