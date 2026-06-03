import { useQuery } from "@tanstack/react-query";
import { fetchStudentPrefects } from "@/lib/api/institution";

export function usePrefects(tenantId?: string, academicYearId?: string) {
  return useQuery({
    queryKey: ["prefects", tenantId, academicYearId],
    queryFn: () => fetchStudentPrefects(tenantId!, academicYearId),
    enabled: !!tenantId && !!academicYearId,
  });
}
