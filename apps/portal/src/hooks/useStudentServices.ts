/**
 * Student Services Hooks - with authorization
 */

import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as studentsApi from '@/lib/api/students';
import { nextRecordPageParam } from '@/lib/api/students/record-page-model';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// Bounded record pages (INV-TRUTH-022): the caller loads more with fetchNextPage.
export const useStudentCertificates = (studentId?: string) => {
  return useInfiniteQuery({
    queryKey: ['student-certificates', studentId],
    queryFn: ({ pageParam }) => studentsApi.fetchStudentCertificates(studentId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextRecordPageParam,
  });
};

export const useStudentAchievements = (studentId?: string) => {
  return useInfiniteQuery({
    queryKey: ['student-achievements', studentId],
    queryFn: ({ pageParam }) => studentsApi.fetchStudentAchievements(studentId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextRecordPageParam,
  });
};

export const useCounselingSessions = (studentId?: string, counselorId?: string) => {
  return useQuery({ queryKey: ['counseling-sessions', studentId, counselorId], queryFn: async () => studentsApi.fetchCounselingSessions(studentId, counselorId) });
};

export const useCreateCounselingSession = () => {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (session: studentsApi.CounselingSessionInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "counseling_sessions");
      const result = await studentsApi.createCounselingSession(session);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "counseling_session.created", entityType: "counseling_session", entityId: result?.id, details: { studentId: session.student_id } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['counseling-sessions'] }); toast.success('Session recorded'); },
  });
};
