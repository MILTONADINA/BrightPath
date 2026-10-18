import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchJSSPracticalAssessments,
  createJSSPracticalAssessment,
  fetchJSSPracticalScores,
} from "@/lib/api/institution";
import { toast } from "sonner";

export function usePracticalAssessments(tenantId?: string, selectedAssessmentId?: string) {
  const queryClient = useQueryClient();

  const assessmentsQuery = useQuery({
    queryKey: ["jss-practical-assessments", tenantId],
    queryFn: () => fetchJSSPracticalAssessments(tenantId!),
    enabled: !!tenantId,
  });

  const scoresQuery = useQuery({
    queryKey: ["jss-practical-scores", tenantId, selectedAssessmentId],
    queryFn: () => fetchJSSPracticalScores(tenantId!, selectedAssessmentId!),
    enabled: !!tenantId && !!selectedAssessmentId,
  });

  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof createJSSPracticalAssessment>[1]) =>
      createJSSPracticalAssessment(tenantId!, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["jss-practical-assessments"] });
      toast.success("Assessment created successfully");
    },
    onError: () => {
      toast.error("Failed to create assessment");
    },
  });

  return {
    assessments: assessmentsQuery.data,
    scores: scoresQuery.data,
    isLoading: assessmentsQuery.isLoading || (selectedAssessmentId ? scoresQuery.isLoading : false),
    error: assessmentsQuery.error || scoresQuery.error,
    createMutation,
  };
}
