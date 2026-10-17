import { useQuery } from "@tanstack/react-query";
import * as reportsApi from "@/lib/api/reports";

// Re-export types from API
export type { StudentReportData } from "@/lib/api/reports";

export function useStudentReport(studentId: string | undefined, termId?: string) {
  return useQuery({
    queryKey: ["student-report", studentId, termId],
    queryFn: async () => {
      if (!studentId || !termId) return null;
      const data = await reportsApi.generateStudentReport(studentId, termId);
      return data?.report || null;
    },
    enabled: !!studentId && !!termId,
  });
}
