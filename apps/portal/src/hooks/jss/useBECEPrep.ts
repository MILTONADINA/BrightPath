import { useQuery } from "@tanstack/react-query";
import { fetchBECEPrepModules, fetchActiveStudents } from "@/lib/api/institution";

export function useBECEPrep(tenantId?: string, subject?: string) {
  const modulesQuery = useQuery({
    queryKey: ["bece-modules", tenantId, subject],
    queryFn: () =>
      fetchBECEPrepModules(
        tenantId!,
        subject !== "all" ? subject : undefined
      ),
    enabled: !!tenantId,
  });

  const studentsQuery = useQuery({
    queryKey: ["jss-students", tenantId],
    queryFn: () => fetchActiveStudents(tenantId!),
    enabled: !!tenantId,
  });

  return {
    modules: modulesQuery.data,
    students: studentsQuery.data,
    isLoading: modulesQuery.isLoading || studentsQuery.isLoading,
    error: modulesQuery.error || studentsQuery.error,
  };
}
