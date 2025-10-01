import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export function useMeanScores(departmentId: string, termId: string) {
  return useQuery({
    queryKey: ['mean-scores', departmentId, termId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('mean_score_cache')
        .select('*')
        .eq('scope_id', departmentId)
        .eq('term_id', termId)
        .eq('scope', 'department');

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
        .select('*')
        .eq('department_id', departmentId)
        .eq('term_id', termId);

      if (error) throw error;
      return data;
    },
    enabled: !!departmentId && !!termId,
  });
}
