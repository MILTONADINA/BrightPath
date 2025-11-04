import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client.ts';
import { useToast } from '@/hooks/use-toast';

export function useMeanScores(departmentId: string, termId: string) {
  return useQuery({
    queryKey: ['mean-scores', departmentId, termId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('mean_score_cache')
        .select(`
          id,
          tenant_id,
          scope,
          scope_id,
          subject_code,
          term_id,
          mean_value,
          computed_at,
          created_at
        `)
        .eq('scope_id', departmentId)
        .eq('term_id', termId)
        .eq('scope', 'department')
        .limit(100);

      if (error) throw error;
      return data;
    },
    enabled: !!departmentId && !!termId,
  });
}

export function useComputeMeanScores() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (termId: string) => {
      const { data, error } = await supabase.rpc('compute_mean_scores', {
        p_term_id: termId,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mean-scores'] });
      toast({
        title: 'Mean scores updated',
        description: 'Department and class means have been recomputed',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to compute mean scores',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
}

export function useAssessmentCoverage(departmentId: string, termId: string) {
  return useQuery({
    queryKey: ['assessment-coverage', departmentId, termId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('assessment_coverage')
        .select(`
          id,
          tenant_id,
          department_id,
          subject_code,
          term_id,
          planned_assessments,
          completed_assessments,
          coverage_percentage,
          created_at,
          updated_at
        `)
        .eq('department_id', departmentId)
        .eq('term_id', termId)
        .limit(100);

      if (error) throw error;
      return data;
    },
    enabled: !!departmentId && !!termId,
  });
}
