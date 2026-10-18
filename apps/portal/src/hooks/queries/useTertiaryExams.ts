/**
 * React Query Hooks for Tertiary Exams - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as examsApi from '@/lib/api/exams';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { Exam, ExamResult } from '@/lib/api/exams';

export function useExams(filters?: { courseId?: string; termId?: string; type?: string }) { return useQuery({ queryKey: ['exams', filters], queryFn: () => examsApi.fetchExams(filters) }); }
export function useExamResults(examId: string) { return useQuery({ queryKey: ['exam-results', examId], queryFn: () => examsApi.fetchExamResults(examId), enabled: !!examId }); }
export function useStudentExamHistory(studentId: string) { return useQuery({ queryKey: ['student-exams', studentId], queryFn: () => examsApi.fetchStudentExamHistory(studentId), enabled: !!studentId }); }

export function useCreateExam() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (exam: Parameters<typeof examsApi.createExam>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exams");
      const result = await examsApi.createExam(exam);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam.created", entityType: "exam", entityId: result?.id, details: { title: exam.title } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exams'] }); toast.success('Exam created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create exam'); },
  });
}

export function useRecordExamResult() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (result: Parameters<typeof examsApi.recordExamResult>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exam_results");
      const data = await examsApi.recordExamResult(result);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_result.recorded", entityType: "exam_result", entityId: data?.id, details: { examId: result.exam_id, studentId: result.student_id } });
      return data;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exam-results'] }); toast.success('Result recorded'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to record result'); },
  });
}

export function usePublishExamResults() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (examId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "exams", examId);
      const result = await examsApi.publishExamResults(examId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exam_results.published", entityType: "exam", entityId: examId, details: { published: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exams'] }); toast.success('Results published'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to publish'); },
  });
}
