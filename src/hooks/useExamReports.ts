/**
 * Exam Reports Hooks
 */

import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchTermsForExamReports,
  fetchClassSections,
  fetchCoursesForReports,
  fetchExamReportStats,
  generatePdfReport,
  type TermForReports,
  type ClassSection,
  type CourseForReports,
  type ExamReportStats,
} from "@/lib/api/exams";

export type { TermForReports, ClassSection, CourseForReports, ExamReportStats };

/**
 * Hook to fetch terms for exam reports
 */
export function useTermsForExamReports() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: () => fetchTermsForExamReports(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch class sections
 */
export function useClassSections() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["class-sections", profile?.tenant_id],
    queryFn: () => fetchClassSections(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch courses for reports
 */
export function useCoursesForReports() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["courses", profile?.tenant_id],
    queryFn: () => fetchCoursesForReports(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch exam report stats
 */
export function useExamReportStats(termId?: string, classId?: string, subjectId?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["exam-report-stats", termId, classId, subjectId, profile?.tenant_id],
    queryFn: () =>
      fetchExamReportStats(
        profile!.tenant_id!,
        termId!,
        classId || undefined,
        subjectId || undefined
      ),
    enabled: !!termId && !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

import { logAuditEvent } from "@/lib/audit/auditLogger";

/**
 * Hook to generate PDF report
 */
export function useGeneratePdfReport() {
  const { profile } = useAuth();
  
  return useMutation({
    mutationFn: async ({
      termId,
      classId,
      courseId,
    }: { termId: string; classId?: string; courseId?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      toast.info("Generating report...");
      const result = await generatePdfReport(termId, classId, courseId);
      
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "exam_report.generated",
        entityType: "exam_report",
        entityId: termId,
        details: { classId, courseId }
      });
      
      return result;
    },
    onSuccess: (data) => {
      if (data?.url) {
        window.open(data.url, "_blank");
        toast.success("Report generated successfully");
      } else {
        toast.success("Report generation initiated");
      }
    },
    onError: (error: Error) => {
      toast.error(`Report generation failed: ${error.message}`);
    },
  });
}
