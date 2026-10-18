import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as gradesApi from '@/lib/api/grades';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export function useMeanScores(departmentId: string, termId: string) {
  return useQuery({ queryKey: ['mean-scores', departmentId, termId], queryFn: async () => gradesApi.fetchMeanScores(departmentId, termId), enabled: !!departmentId && !!termId });
}

export function useComputeMeanScores() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (termId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "mean_scores");
      const result = await gradesApi.computeMeanScoresRPC(termId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "mean_scores.computed", entityType: "mean_scores", details: { termId } });
      return result;
    },
    onSuccess: () => { toast({ title: 'Mean scores updated', description: 'Department and class means have been recomputed' }); return queryClient.invalidateQueries({ queryKey: ['mean-scores'] }); },
    onError: (error: Error) => { toast({ title: 'Failed to compute mean scores', description: error.message, variant: 'destructive' }); },
  });
}

export function useAssessmentCoverage(departmentId: string, termId: string) {
  return useQuery({ queryKey: ['assessment-coverage', departmentId, termId], queryFn: async () => gradesApi.fetchAssessmentCoverage(departmentId, termId), enabled: !!departmentId && !!termId });
}
