import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";

export function useStudentReport(studentId: string | undefined, termId?: string) {
  return useQuery({
    queryKey: ["student-report", studentId, termId],
    queryFn: async () => {
      if (!studentId) return null;

      const { data, error } = await supabase.functions.invoke(
        "generate-student-report",
        {
          body: { studentId, termId },
        }
      );

      if (error) throw error;
      return data.report;
    },
    enabled: !!studentId,
  });
}
