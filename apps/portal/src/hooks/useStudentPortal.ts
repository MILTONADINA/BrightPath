import { useQuery } from "@tanstack/react-query";
import { studentPortalService } from "@/lib/api/student-portal";
import { useAuth } from "@/contexts/AuthContext";
import type { StudentInvoice } from "@/lib/api/student-portal";

export function useStudentProfile() {
  const { profile } = useAuth();
  
  return useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: () => studentPortalService.getStudentProfile(profile?.id || ""),
    enabled: !!profile?.id && !!profile?.tenant_id,
  });
}

export function useStudentCoursesCount(studentId: string | undefined) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student-courses", studentId],
    queryFn: () => studentPortalService.getCoursesCount(studentId || "", profile?.tenant_id || ""),
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

export function useStudentRecentGrades(studentId: string | undefined) {
  return useQuery({
    queryKey: ["student-recent-grades", studentId],
    queryFn: () => studentPortalService.getRecentGrades(studentId || ""),
    enabled: !!studentId,
  });
}

export function useStudentGrades(studentId: string | undefined, termId?: string) {
  return useQuery({
    queryKey: ["student-grades", studentId, termId],
    queryFn: () => studentPortalService.getStudentGrades(studentId || "", termId),
    enabled: !!studentId,
  });
}

export function useStudentInvoices(studentId: string | undefined) {
  const { profile } = useAuth();
  
  return useQuery({
    queryKey: ["student-invoices", studentId, profile?.tenant_id],
    queryFn: () => studentPortalService.getStudentInvoices(studentId || "", profile?.tenant_id || ""),
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

export function useStudentTerms() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["student-terms", profile?.tenant_id],
    queryFn: () => studentPortalService.getTerms(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });
}

export function useStudentPayments(invoices: StudentInvoice[] | undefined) {
  const { profile } = useAuth();
  const invoiceIds = invoices?.map(inv => inv.id) || [];
  
  return useQuery({
    queryKey: ["student-payments", invoiceIds.join(','), profile?.tenant_id],
    queryFn: () => studentPortalService.getStudentPayments(invoiceIds, profile?.tenant_id || ""),
    enabled: !!invoices && invoices.length > 0 && !!profile?.tenant_id,
  });
}
