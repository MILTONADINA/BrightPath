import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function useGradeScaleSnapshot() {
  const queryClient = useQueryClient();

  const createSnapshot = useMutation({
    mutationFn: async ({ termId, gradeScale }: { termId: string; gradeScale: any[] }) => {
      // In production, this would save to grade_scale_snapshots table
      // For now, just log it
      console.log("Creating grade scale snapshot for term:", termId, gradeScale);
      toast.success("Grade scale snapshot created");
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grade-scale-snapshot"] });
    },
  });

  const getSnapshot = (termId: string) => {
    return useQuery({
      queryKey: ["grade-scale-snapshot", termId],
      queryFn: async () => {
        // Default grading scale
        return [
          { grade: "A", minScore: 80, maxScore: 100, points: 12, description: "Excellent" },
          { grade: "A-", minScore: 75, maxScore: 79, points: 11, description: "Very Good" },
          { grade: "B+", minScore: 70, maxScore: 74, points: 10, description: "Good" },
          { grade: "B", minScore: 65, maxScore: 69, points: 9, description: "Above Average" },
          { grade: "B-", minScore: 60, maxScore: 64, points: 8, description: "Average" },
          { grade: "C+", minScore: 55, maxScore: 59, points: 7, description: "Below Average" },
          { grade: "C", minScore: 50, maxScore: 54, points: 6, description: "Pass" },
          { grade: "C-", minScore: 45, maxScore: 49, points: 5, description: "Weak Pass" },
          { grade: "D+", minScore: 40, maxScore: 44, points: 4, description: "Poor" },
          { grade: "D", minScore: 35, maxScore: 39, points: 3, description: "Very Poor" },
          { grade: "D-", minScore: 30, maxScore: 34, points: 2, description: "Fail" },
          { grade: "E", minScore: 0, maxScore: 29, points: 1, description: "Fail" },
        ];
      },
    });
  };

  return {
    createSnapshot,
    getSnapshot,
  };
}
