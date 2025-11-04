import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";

export function useMeanScoreSync() {
  const queryClient = useQueryClient();

  const computeMeanScores = useMutation({
    mutationFn: async (termId: string) => {
      // Call the database function to compute mean scores
      const { data, error } = await supabase.rpc("compute_mean_scores", {
        p_term_id: termId,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Mean scores computed successfully");
      queryClient.invalidateQueries({ queryKey: ["mean-scores"] });
      queryClient.invalidateQueries({ queryKey: ["department-mean-scores"] });
      queryClient.invalidateQueries({ queryKey: ["class-mean-scores"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to compute mean scores: ${error.message}`);
    },
  });

  return {
    computeMeanScores,
  };
}
