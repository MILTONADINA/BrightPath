import { useQuery } from "@tanstack/react-query";
import { fetchSubjectPathways } from "@/lib/api/institution";

export function useSubjectPathways(tenantId?: string) {
  return useQuery({
    queryKey: ["subject-pathways", tenantId],
    queryFn: () => fetchSubjectPathways(tenantId!),
    enabled: !!tenantId,
  });
}
